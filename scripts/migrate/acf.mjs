// Generic ACF block-data un-flattener.
//
// ACF blocks store their values in the block comment as a FLAT object:
//   { "image_htb_position": "background",           // group "image_htb" > "position"
//     "add_content_htb": ["text","buttons"],          // flexible content: layout names
//     "add_content_htb_0_heading": "Meet the Team",   // row 0 > "heading"
//     "_add_content_htb_0_heading": "field_66b6…" }   // field-key twin (ignored)
//
// Given the field definitions exported from ACF, this rebuilds the nested
// structure: groups → objects, repeaters → arrays, flexible content → arrays of
// { layout, ...fields }. It is block-agnostic, so it works for any ROAR block
// (or any ACF block on any site).

const CONTAINERS = new Set(['group', 'repeater', 'flexible_content']);

/** Read a field's raw value: by flattened name first, then by field key. */
function raw(data, name, field) {
	if (Object.prototype.hasOwnProperty.call(data, name)) return data[name];
	if (field.key && Object.prototype.hasOwnProperty.call(data, field.key)) return data[field.key];
	return undefined;
}

/**
 * @param {object} data      flat ACF block data (or a nested object, see below)
 * @param {object[]} fields  ACF field definitions for this level
 * @param {string} prefix    flattened-name prefix for this level ('' at the top)
 * @param {Set<string>} used collects every flat key consumed (to report leftovers)
 */
export function unflatten(data, fields, prefix = '', used = new Set()) {
	const out = {};
	for (const f of fields) {
		if (!f.name) continue; // "message" / "tab" fields have no name and no value
		const name = prefix + f.name;
		const value = raw(data, name, f);
		if (value !== undefined) used.add(name);
		used.add('_' + name);

		if (f.type === 'group') {
			// Groups are flattened as name_sub; some ACF versions nest them instead.
			out[f.name] = isPlainObject(value)
				? unflatten(value, f.sub_fields || [], '', new Set())
				: unflatten(data, f.sub_fields || [], name + '_', used);
		} else if (f.type === 'repeater') {
			if (Array.isArray(value)) {
				out[f.name] = value.map((row) => unflatten(row, f.sub_fields || [], '', new Set()));
			} else {
				const count = Number(value) || 0;
				out[f.name] = Array.from({ length: count }, (_, i) =>
					unflatten(data, f.sub_fields || [], `${name}_${i}_`, used),
				);
			}
		} else if (f.type === 'flexible_content') {
			const layouts = Object.values(f.layouts || {});
			const rows = Array.isArray(value) ? value : [];
			out[f.name] = rows.map((row, i) => {
				const layoutName = typeof row === 'string' ? row : row?.acf_fc_layout;
				const layout = layouts.find((l) => l.name === layoutName);
				if (!layout) return { layout: layoutName, _unknownLayout: true };
				const fieldsOut = typeof row === 'string'
					? unflatten(data, layout.sub_fields || [], `${name}_${i}_`, used)
					: unflatten(row, layout.sub_fields || [], '', new Set());
				return { layout: layoutName, ...fieldsOut };
			});
		} else {
			out[f.name] = value;
		}
	}
	return out;
}

/** Flat keys present in the data that no field definition explained. */
export function leftoverKeys(data, used) {
	return Object.keys(data).filter((k) => !used.has(k) && !k.startsWith('_'));
}

/** Field definitions that apply to a given block name (block may match several groups). */
export function fieldsForBlock(fieldGroups, blockName) {
	return fieldGroups
		.filter((g) => g.location.some((or) => or.some((c) => c.param === 'block' && c.operator === '==' && c.value === blockName)))
		.flatMap((g) => g.fields);
}

/** Field definitions that apply to a post type / page template / options page. */
export function fieldsForLocation(fieldGroups, param, value) {
	return fieldGroups
		.filter((g) => g.location.some((or) => or.some((c) => c.param === param && c.operator === '==' && c.value === value)))
		.flatMap((g) => g.fields);
}

export function isPlainObject(v) {
	return v !== null && typeof v === 'object' && !Array.isArray(v);
}

export { CONTAINERS };
