<?php
/**
 * Plugin Name: Moura Conector
 * Description: Envia ao Moura Hub a lista de plugins, temas e versões deste site. Só envia: não recebe comandos e não altera nada.
 * Version: 1.0.0
 * Requires at least: 5.3
 * Requires PHP: 7.0
 * Author: Moura Digital
 * Author URI: https://rafaelmoura.net
 * License: GPL-2.0-or-later
 * Update URI: false
 */

defined( 'ABSPATH' ) || exit;

define( 'MOURA_CONECTOR_VERSION', '1.0.0' );
// Fixo no código de propósito: nenhuma opção do site consegue desviar a lista ou a chave.
define( 'MOURA_CONECTOR_ENDPOINT', 'https://hub.rafaelmoura.net/api/conector/inventario' );

const MOURA_CONECTOR_KEY    = 'moura_conector_key';
const MOURA_CONECTOR_STATUS = 'moura_conector_status';
const MOURA_CONECTOR_DAILY  = 'moura_conector_daily';
const MOURA_CONECTOR_SOON   = 'moura_conector_soon';

/* ---------- Agendamento ---------- */

function moura_conector_schedule() {
	if ( ! wp_next_scheduled( MOURA_CONECTOR_DAILY ) ) {
		// Hora sorteada: os sites não enviam todos ao mesmo tempo.
		wp_schedule_event( time() + wp_rand( HOUR_IN_SECONDS, DAY_IN_SECONDS ), 'daily', MOURA_CONECTOR_DAILY );
	}
}
register_activation_hook( __FILE__, 'moura_conector_schedule' );
// Se o agendamento sumir (migração, limpeza do cron), volta sozinho.
add_action( 'admin_init', 'moura_conector_schedule' );

function moura_conector_unschedule() {
	wp_clear_scheduled_hook( MOURA_CONECTOR_DAILY );
	wp_clear_scheduled_hook( MOURA_CONECTOR_SOON );
}
register_deactivation_hook( __FILE__, 'moura_conector_unschedule' );

/** Algo mudou: envia em 1 minuto. Mudanças seguidas viram um envio só. */
function moura_conector_send_soon() {
	if ( get_option( MOURA_CONECTOR_KEY ) && ! wp_next_scheduled( MOURA_CONECTOR_SOON ) ) {
		wp_schedule_single_event( time() + MINUTE_IN_SECONDS, MOURA_CONECTOR_SOON );
	}
}
add_action( 'activated_plugin', 'moura_conector_send_soon', 10, 0 );
add_action( 'deleted_plugin', 'moura_conector_send_soon', 10, 0 );
add_action( 'deleted_theme', 'moura_conector_send_soon', 10, 0 );
add_action( 'switch_theme', 'moura_conector_send_soon', 10, 0 );
add_action( 'upgrader_process_complete', 'moura_conector_send_soon', 10, 0 );

/** Ao desativar o próprio conector não há o que agendar: ele não estará mais ativo. */
function moura_conector_on_deactivated( $plugin ) {
	if ( plugin_basename( __FILE__ ) !== $plugin ) {
		moura_conector_send_soon();
	}
}
add_action( 'deactivated_plugin', 'moura_conector_on_deactivated' );

add_action( MOURA_CONECTOR_DAILY, 'moura_conector_send' );
add_action( MOURA_CONECTOR_SOON, 'moura_conector_send' );

/* ---------- Lista e envio ---------- */

function moura_conector_items() {
	require_once ABSPATH . 'wp-admin/includes/plugin.php';
	$items = array();

	foreach ( get_plugins() as $file => $data ) {
		$folder  = dirname( $file );
		$items[] = array(
			'type'    => 'plugin',
			'slug'    => '.' === $folder ? basename( $file, '.php' ) : $folder,
			'name'    => sanitize_text_field( $data['Name'] ),
			'version' => sanitize_text_field( $data['Version'] ),
			'active'  => is_plugin_active( $file ),
		);
	}

	// Tema filho ativo usa também o tema pai: os dois contam como ativos.
	$in_use = array( get_stylesheet(), get_template() );
	foreach ( wp_get_themes() as $folder => $theme ) {
		$items[] = array(
			'type'    => 'theme',
			'slug'    => basename( (string) $folder ),
			'name'    => sanitize_text_field( $theme->get( 'Name' ) ),
			'version' => sanitize_text_field( (string) $theme->get( 'Version' ) ),
			'active'  => in_array( (string) $folder, $in_use, true ),
		);
	}
	return $items;
}

function moura_conector_send() {
	$key = get_option( MOURA_CONECTOR_KEY );
	if ( ! $key ) {
		return;
	}
	$items = moura_conector_items();
	$body  = wp_json_encode(
		array(
			'site_url'          => home_url( '/' ),
			'wp_version'        => get_bloginfo( 'version' ),
			'connector_version' => MOURA_CONECTOR_VERSION,
			'items'             => $items,
		)
	);

	if ( false === $body ) {
		moura_conector_save_status( false, 'Não foi possível montar a lista.' );
		return;
	}
	$response = wp_remote_post(
		MOURA_CONECTOR_ENDPOINT,
		array(
			'timeout'             => 20,
			'redirection'         => 0, // A chave nunca segue para outro endereço.
			'limit_response_size' => 10 * KB_IN_BYTES,
			'headers'             => array(
				'Authorization' => 'Bearer ' . $key,
				'Content-Type'  => 'application/json',
			),
			'body'                => $body,
		)
	);

	if ( is_wp_error( $response ) ) {
		moura_conector_save_status( false, 'Sem resposta do Hub: ' . $response->get_error_message() );
		return;
	}
	$code  = (int) wp_remote_retrieve_response_code( $response );
	$reply = json_decode( wp_remote_retrieve_body( $response ), true );
	if ( 200 === $code && ! empty( $reply['ok'] ) ) {
		moura_conector_save_status( true, sprintf( 'O Hub recebeu %d itens.', count( $items ) ) );
		return;
	}
	$message = isset( $reply['error'] ) && is_string( $reply['error'] ) ? $reply['error'] : 'O Hub não aceitou a lista.';
	moura_conector_save_status( false, sprintf( '%s (código %d)', $message, $code ) );
}

/** Guarda o resultado do último envio. A resposta do Hub é só texto para mostrar, nunca uma ordem. */
function moura_conector_save_status( $ok, $message ) {
	$previous = get_option( MOURA_CONECTOR_STATUS );
	$status   = array(
		'ok'      => $ok,
		'message' => sanitize_text_field( $message ),
		'at'      => time(),
		'last_ok' => $ok ? time() : ( isset( $previous['last_ok'] ) ? (int) $previous['last_ok'] : 0 ),
	);
	update_option( MOURA_CONECTOR_STATUS, $status, false );
}

/* ---------- Configurações > Moura Conector ---------- */

function moura_conector_menu() {
	add_options_page( 'Moura Conector', 'Moura Conector', 'manage_options', 'moura-conector', 'moura_conector_page' );
}
add_action( 'admin_menu', 'moura_conector_menu' );

function moura_conector_action_link( $links ) {
	array_unshift( $links, sprintf( '<a href="%s">Configurações</a>', esc_url( moura_conector_page_url() ) ) );
	return $links;
}
add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), 'moura_conector_action_link' );

function moura_conector_page_url( $args = array() ) {
	return add_query_arg( array( 'page' => 'moura-conector' ) + $args, admin_url( 'options-general.php' ) );
}

/** Só administrador, e só a partir do formulário desta página (nonce). */
function moura_conector_guard( $action ) {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( 'Você não tem permissão para fazer isso.', '', array( 'response' => 403 ) );
	}
	check_admin_referer( $action );
}

/** Botão "Enviar agora": guarda a chave, se uma nova foi colada, e envia. */
function moura_conector_handle_send() {
	moura_conector_guard( 'moura_conector_send' );
	$key = isset( $_POST['moura_key'] ) && is_string( $_POST['moura_key'] ) ? trim( wp_unslash( $_POST['moura_key'] ) ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- conferida pelo formato abaixo.
	$args = array();
	if ( '' !== $key && ! preg_match( '/\Amhc_[A-Za-z0-9_-]{43}\z/', $key ) ) {
		$args['aviso'] = 'formato';
	} elseif ( '' === $key && ! get_option( MOURA_CONECTOR_KEY ) ) {
		$args['aviso'] = 'vazia';
	} else {
		if ( '' !== $key ) {
			update_option( MOURA_CONECTOR_KEY, $key, false );
		}
		moura_conector_send();
	}
	wp_safe_redirect( moura_conector_page_url( $args ) );
	exit;
}
add_action( 'admin_post_moura_conector_send', 'moura_conector_handle_send' );

function moura_conector_handle_forget() {
	moura_conector_guard( 'moura_conector_forget' );
	delete_option( MOURA_CONECTOR_KEY );
	delete_option( MOURA_CONECTOR_STATUS );
	wp_clear_scheduled_hook( MOURA_CONECTOR_SOON );
	wp_safe_redirect( moura_conector_page_url( array( 'aviso' => 'apagada' ) ) );
	exit;
}
add_action( 'admin_post_moura_conector_forget', 'moura_conector_handle_forget' );

function moura_conector_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$key     = (string) get_option( MOURA_CONECTOR_KEY, '' );
	$status  = get_option( MOURA_CONECTOR_STATUS );
	$notices = array(
		'formato' => array( 'error', 'Essa chave não tem o formato certo. Copie de novo no Hub.' ),
		'vazia'   => array( 'error', 'Cole a chave gerada no Hub antes de enviar.' ),
		'apagada' => array( 'success', 'Chave apagada deste site. Para bloqueá-la de vez, revogue também no Hub.' ),
	);
	$notice  = isset( $_GET['aviso'] ) ? sanitize_key( wp_unslash( $_GET['aviso'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification -- só escolhe um texto fixo.
	$format  = get_option( 'date_format' ) . ' ' . get_option( 'time_format' );
	?>
	<div class="wrap">
		<h1>Moura Conector</h1>
		<?php if ( isset( $notices[ $notice ] ) ) : ?>
			<div class="notice notice-<?php echo esc_attr( $notices[ $notice ][0] ); ?>"><p><?php echo esc_html( $notices[ $notice ][1] ); ?></p></div>
		<?php endif; ?>
		<p>Envia ao Moura Hub o nome e a versão dos plugins e temas, se cada um está ativo e a versão do WordPress.<br>
		Não recebe comandos, não pede senha de administrador e não altera nada no site.</p>

		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="moura_conector_send">
			<?php wp_nonce_field( 'moura_conector_send' ); ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><label for="moura_key">Chave do site</label></th>
					<td>
						<input type="password" id="moura_key" name="moura_key" class="regular-text" autocomplete="new-password" spellcheck="false">
						<p class="description">
							<?php if ( $key ) : ?>
								Chave guardada, com final <code><?php echo esc_html( substr( $key, -4 ) ); ?></code>. Deixe em branco para continuar com ela.
							<?php else : ?>
								Gere a chave no Moura Hub, em Segurança, e cole aqui.
							<?php endif; ?>
						</p>
					</td>
				</tr>
				<tr>
					<th scope="row">Último envio</th>
					<td>
						<?php if ( is_array( $status ) ) : ?>
							<strong><?php echo $status['ok'] ? 'Enviado' : 'Falhou'; ?></strong>
							em <?php echo esc_html( wp_date( $format, $status['at'] ) ); ?><br>
							<?php echo esc_html( $status['message'] ); ?>
							<?php if ( ! $status['ok'] && $status['last_ok'] ) : ?>
								<br>Último envio aceito: <?php echo esc_html( wp_date( $format, $status['last_ok'] ) ); ?>
							<?php endif; ?>
						<?php else : ?>
							Nenhum envio ainda.
						<?php endif; ?>
						<p class="description">Depois do primeiro, o envio é automático: uma vez por dia e quando algo muda.</p>
					</td>
				</tr>
			</table>
			<?php submit_button( 'Enviar agora' ); ?>
		</form>

		<?php if ( $key ) : ?>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
				<input type="hidden" name="action" value="moura_conector_forget">
				<?php wp_nonce_field( 'moura_conector_forget' ); ?>
				<?php submit_button( 'Apagar a chave deste site', 'link-delete', 'submit', false ); ?>
			</form>
		<?php endif; ?>
	</div>
	<?php
}
