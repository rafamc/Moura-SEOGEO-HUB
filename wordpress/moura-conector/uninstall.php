<?php
/** Ao apagar o plugin, não fica nada no banco: nem a chave, nem o último envio, nem as visitas de robôs, nem a medição de formulários, nem a de rolagem e cliques, nem a fila de leads, nem o agendamento. */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

function moura_conector_cleanup() {
	global $wpdb;
	$wpdb->query( "DROP TABLE IF EXISTS {$wpdb->prefix}moura_conector_robos" ); // phpcs:ignore WordPress.DB
	$wpdb->query( "DROP TABLE IF EXISTS {$wpdb->prefix}moura_conector_leitura" ); // phpcs:ignore WordPress.DB
	$wpdb->query( "DROP TABLE IF EXISTS {$wpdb->prefix}moura_conector_leads" ); // phpcs:ignore WordPress.DB
	delete_option( 'moura_conector_table' );
	delete_option( 'moura_conector_key' );
	delete_option( 'moura_conector_status' );
	delete_option( 'moura_conector_forms' );
	delete_option( 'moura_conector_reading' );
	delete_option( 'moura_conector_leads' );
	delete_option( 'moura_conector_leads_state' );
	wp_clear_scheduled_hook( 'moura_conector_daily' );
	wp_clear_scheduled_hook( 'moura_conector_soon' );
	wp_clear_scheduled_hook( 'moura_conector_leads_send' );
}

if ( is_multisite() ) {
	foreach ( get_sites( array( 'fields' => 'ids', 'number' => 0 ) ) as $moura_conector_site ) {
		switch_to_blog( $moura_conector_site );
		moura_conector_cleanup();
		restore_current_blog();
	}
} else {
	moura_conector_cleanup();
}
