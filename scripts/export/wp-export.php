<?php
/**
 * Read-only export of a ROAR WordPress site for the Astro migration.
 *
 * Run with WP-CLI from the WordPress root (plugins loaded so ACF works):
 *   wp eval-file <this file> <output.json>
 *
 * Writes one JSON file: site info, posts (raw block content + rendered HTML +
 * ACF post fields + Yoast SEO), ACF field definitions, attachments, menus,
 * theme options and redirects. Never writes to the database.
 */

$out = $args[0] ?? 'wp-export.json';

$post_types = ['page', 'post', 'team', 'oes-testimonials'];

/** ACF post-level fields (not block fields), keyed by field name. */
function lasst_post_fields($id)
{
	if (!function_exists('get_field_objects')) {
		return [];
	}
	$objs = get_field_objects($id, false) ?: [];
	$fields = [];
	foreach ($objs as $name => $obj) {
		$fields[$name] = $obj['value'];
	}
	return $fields;
}

function lasst_terms($id, $type)
{
	$terms = [];
	foreach (get_object_taxonomies($type) as $tax) {
		$list = wp_get_post_terms($id, $tax, ['fields' => 'all']);
		if (is_wp_error($list) || !$list) {
			continue;
		}
		$terms[$tax] = array_map(fn($t) => ['id' => $t->term_id, 'slug' => $t->slug, 'name' => html_entity_decode($t->name)], $list);
	}
	return $terms;
}

$posts = [];
$q = new WP_Query([
	'post_type'      => $post_types,
	'post_status'    => 'publish',
	'posts_per_page' => -1,
	'orderby'        => 'ID',
	'order'          => 'ASC',
	'no_found_rows'  => true,
]);
foreach ($q->posts as $p) {
	setup_postdata($GLOBALS['post'] = $p);
	$posts[] = [
		'id'             => $p->ID,
		'type'           => $p->post_type,
		'slug'           => $p->post_name,
		'path'           => wp_make_link_relative(get_permalink($p)),
		'title'          => html_entity_decode(get_the_title($p), ENT_QUOTES),
		'date'           => get_post_time('c', true, $p),
		'modified'       => get_post_modified_time('c', true, $p),
		'parent'         => $p->post_parent,
		'menu_order'     => $p->menu_order,
		'template'       => get_page_template_slug($p),
		'excerpt'        => $p->post_excerpt,
		'featured_image' => (int) get_post_thumbnail_id($p),
		'author'         => get_the_author_meta('display_name', $p->post_author),
		'terms'          => lasst_terms($p->ID, $p->post_type),
		'content_raw'    => $p->post_content,
		// Rendered HTML is only needed for core-block content (blog posts).
		'content_html'   => $p->post_type === 'post' ? apply_filters('the_content', $p->post_content) : null,
		'acf'            => lasst_post_fields($p->ID),
		'seo'            => [
			'title'       => get_post_meta($p->ID, '_yoast_wpseo_title', true),
			'description' => get_post_meta($p->ID, '_yoast_wpseo_metadesc', true),
			'noindex'     => get_post_meta($p->ID, '_yoast_wpseo_meta-robots-noindex', true) === '1',
			'canonical'   => get_post_meta($p->ID, '_yoast_wpseo_canonical', true),
			'og_image'    => get_post_meta($p->ID, '_yoast_wpseo_opengraph-image', true),
		],
	];
}
wp_reset_postdata();

// ACF field definitions (with nested sub_fields / layouts) — the type map
// the migration needs to un-flatten block data.
$field_groups = [];
if (function_exists('acf_get_field_groups')) {
	foreach (acf_get_field_groups() as $g) {
		$field_groups[] = [
			'key'      => $g['key'],
			'title'    => $g['title'],
			'location' => $g['location'],
			'fields'   => acf_get_fields($g['key']) ?: [],
		];
	}
}

$attachments = [];
$upload_base = wp_get_upload_dir()['basedir'];
foreach (get_posts(['post_type' => 'attachment', 'post_status' => 'inherit', 'posts_per_page' => -1]) as $a) {
	$file = get_attached_file($a->ID);
	$rel  = $file ? ltrim(str_replace('\\', '/', substr($file, strlen($upload_base))), '/') : null;
	// Theme-registered crops (img-1400-900 etc.) — templates ask for these by name.
	$sizes = [];
	$meta  = wp_get_attachment_metadata($a->ID);
	if ($rel && !empty($meta['sizes'])) {
		$dir = dirname($rel);
		foreach ($meta['sizes'] as $name => $s) {
			$sizes[$name] = ($dir === '.' ? '' : $dir . '/') . $s['file'];
		}
	}
	$attachments[$a->ID] = [
		'id'    => $a->ID,
		'sizes' => $sizes,
		'file'  => $rel,
		'mime'  => $a->post_mime_type,
		'alt'   => get_post_meta($a->ID, '_wp_attachment_image_alt', true),
		'title' => $a->post_title,
	];
}

$menus = [];
foreach (wp_get_nav_menus() as $m) {
	$items = wp_get_nav_menu_items($m->term_id) ?: [];
	$menus[] = [
		'id'    => $m->term_id,
		'name'  => $m->name,
		'slug'  => $m->slug,
		'items' => array_map(fn($i) => [
			'id'        => $i->ID,
			'parent'    => (int) $i->menu_item_parent,
			'title'     => html_entity_decode($i->title, ENT_QUOTES),
			'url'       => $i->url,
			'object'    => $i->object,
			'object_id' => (int) $i->object_id,
			'target'    => $i->target,
			'classes'   => array_values(array_filter((array) $i->classes)),
		], $items),
	];
}

global $wpdb;
$redirects = [];
if ($wpdb->get_var("SHOW TABLES LIKE '{$wpdb->prefix}redirection_items'")) {
	$redirects = $wpdb->get_results(
		"SELECT url, action_data, action_code, regex FROM {$wpdb->prefix}redirection_items WHERE status='enabled' AND action_type='url'",
		ARRAY_A
	);
}

$export = [
	'generated_at' => gmdate('c'),
	'site'         => [
		'name'          => get_bloginfo('name'),
		'description'   => get_bloginfo('description'),
		'url'           => home_url(),
		'page_on_front' => (int) get_option('page_on_front'),
		'menu_locations' => get_nav_menu_locations(),
	],
	'theme_options' => function_exists('get_fields') ? (get_fields('option') ?: []) : [],
	'field_groups'  => $field_groups,
	'posts'         => $posts,
	'attachments'   => $attachments,
	'menus'         => $menus,
	'redirects'     => $redirects,
];

file_put_contents($out, wp_json_encode($export, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
WP_CLI::success(sprintf('Exported %d posts, %d field groups, %d attachments to %s', count($posts), count($field_groups), count($attachments), $out));
