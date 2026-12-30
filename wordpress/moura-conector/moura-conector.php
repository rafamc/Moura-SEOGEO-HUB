<?php
/**
 * Plugin Name: Moura Conector
 * Description: Envia ao Moura Hub a lista de plugins, temas e versões deste site e conta as visitas de robôs de IA. Se você ligar, mede no GA4 os formulários enviados. Não recebe comandos.
 * Version: 1.2.0
 * Requires at least: 5.3
 * Requires PHP: 7.0
 * Author: Moura Digital
 * Author URI: https://rafaelmoura.net
 * License: GPL-2.0-or-later
 * Update URI: false
 */

defined( 'ABSPATH' ) || exit;

define( 'MOURA_CONECTOR_VERSION', '1.2.0' );
// Fixo no código de propósito: nenhuma opção do site consegue desviar a lista ou a chave.
define( 'MOURA_CONECTOR_ENDPOINT', 'https://hub.rafaelmoura.net/api/conector/inventario' );
define( 'MOURA_CONECTOR_BOTS_ENDPOINT', 'https://hub.rafaelmoura.net/api/conector/robos' );

const MOURA_CONECTOR_KEY    = 'moura_conector_key';
const MOURA_CONECTOR_STATUS = 'moura_conector_status';
const MOURA_CONECTOR_DAILY  = 'moura_conector_daily';
const MOURA_CONECTOR_SOON   = 'moura_conector_soon';
const MOURA_CONECTOR_TABLE  = 'moura_conector_table';
const MOURA_CONECTOR_FORMS  = 'moura_conector_forms';

/* ---------- Agendamento ---------- */

function moura_conector_schedule() {
	if ( ! wp_next_scheduled( MOURA_CONECTOR_DAILY ) ) {
		// Hora sorteada: os sites não enviam todos ao mesmo tempo.
		wp_schedule_event( time() + wp_rand( HOUR_IN_SECONDS, DAY_IN_SECONDS ), 'daily', MOURA_CONECTOR_DAILY );
	}
	moura_conector_create_table();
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

/* ---------- Robôs de IA ---------- */

/** Trechos do user agent. Ao mudar, mudar também ROBOS em src/lib/robos-ia.ts, no Hub. */
function moura_conector_bots() {
	return array(
		'GPTBot', 'OAI-SearchBot', 'ChatGPT-User',
		'ClaudeBot', 'Claude-SearchBot', 'Claude-User',
		'PerplexityBot', 'Perplexity-User',
		'Google-Agent', 'Google-GeminiNotebook',
		'Applebot', 'meta-externalagent', 'meta-webindexer', 'meta-externalfetcher',
		'Bytespider', 'CCBot',
	);
}

function moura_conector_table() {
	global $wpdb;
	return $wpdb->prefix . 'moura_conector_robos';
}

/** Tabela pequena, esvaziada a cada envio. Atualizar o plugin não roda a ativação: por isso também no admin_init. */
function moura_conector_create_table() {
	global $wpdb;
	if ( get_option( MOURA_CONECTOR_TABLE ) ) {
		return;
	}
	$table = moura_conector_table();
	// phpcs:ignore WordPress.DB -- o nome da tabela não vem de fora.
	$ok = $wpdb->query( "CREATE TABLE IF NOT EXISTS {$table} (
		id CHAR(32) NOT NULL PRIMARY KEY,
		hour_utc DATETIME NOT NULL,
		bot VARCHAR(40) NOT NULL,
		path VARCHAR(190) NOT NULL,
		status SMALLINT UNSIGNED NOT NULL,
		ip VARCHAR(45) NOT NULL,
		hits INT UNSIGNED NOT NULL,
		last_utc DATETIME NOT NULL,
		KEY hour_utc (hour_utc)
	) " . $wpdb->get_charset_collate() );
	if ( false !== $ok ) {
		update_option( MOURA_CONECTOR_TABLE, 1, true );
	}
}

/** Visitante comum sai na primeira linha: só robô de IA chega a gravar. */
function moura_conector_watch_bots() {
	$agent = isset( $_SERVER['HTTP_USER_AGENT'] ) ? (string) $_SERVER['HTTP_USER_AGENT'] : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- só comparado com uma lista fixa.
	if ( ! preg_match( '/' . implode( '|', moura_conector_bots() ) . '/i', $agent, $found ) ) {
		return;
	}
	if ( ! get_option( MOURA_CONECTOR_KEY ) || ! get_option( MOURA_CONECTOR_TABLE ) ) {
		return;
	}
	foreach ( moura_conector_bots() as $bot ) {
		if ( 0 === strcasecmp( $bot, $found[0] ) ) {
			// No fim da página já se sabe a resposta: 200, 301, 404...
			add_action(
				'shutdown',
				function () use ( $bot ) {
					moura_conector_count_bot( $bot );
				}
			);
			return;
		}
	}
}
add_action( 'init', 'moura_conector_watch_bots', 0 );

function moura_conector_count_bot( $bot ) {
	global $wpdb;
	// phpcs:disable WordPress.Security.ValidatedSanitizedInput -- limpos abaixo.
	$uri = isset( $_SERVER['REQUEST_URI'] ) ? (string) $_SERVER['REQUEST_URI'] : '/';
	$ip  = isset( $_SERVER['REMOTE_ADDR'] ) ? (string) $_SERVER['REMOTE_ADDR'] : '';
	// phpcs:enable
	// O que vem depois do "?" fica de fora: pode ter dado pessoal.
	$path   = substr( preg_replace( '/[^\x21-\x7E]/', '', strtok( $uri, '?' ) ), 0, 190 );
	$path   = '' === $path ? '/' : $path;
	$ip     = filter_var( $ip, FILTER_VALIDATE_IP ) ? $ip : '';
	$status = (int) http_response_code();
	$status = $status ? $status : 200;
	$hour   = gmdate( 'Y-m-d H:00:00' );
	$now    = gmdate( 'Y-m-d H:i:s' );
	$table  = moura_conector_table();
	// phpcs:disable WordPress.DB -- o nome da tabela não vem de fora.
	// Teto por hora: ninguém enche o banco fingindo ser robô.
	if ( (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$table} WHERE hour_utc = %s", $hour ) ) >= 500 ) {
		return;
	}
	$wpdb->query(
		$wpdb->prepare(
			"INSERT INTO {$table} (id, hour_utc, bot, path, status, ip, hits, last_utc) VALUES (%s, %s, %s, %s, %d, %s, 1, %s)
			ON DUPLICATE KEY UPDATE hits = hits + 1, last_utc = VALUES(last_utc)",
			md5( implode( '|', array( $hour, $bot, $path, $status, $ip ) ) ),
			$hour,
			$bot,
			$path,
			$status,
			$ip,
			$now
		)
	);
	// phpcs:enable
}

/**
 * Envia só horas já encerradas e apaga o que o Hub confirmou. Cada hora vai inteira em um
 * envio: se a resposta se perder, repetir manda o mesmo total e o Hub não soma de novo.
 */
function moura_conector_send_bots( $key ) {
	global $wpdb;
	if ( ! get_option( MOURA_CONECTOR_TABLE ) ) {
		return '';
	}
	$table = moura_conector_table();
	$now   = gmdate( 'Y-m-d H:00:00' );
	$sent  = 0;
	// phpcs:disable WordPress.DB -- o nome da tabela não vem de fora.
	// Guarda IP: não fica no site mais que 8 dias, mesmo sem conseguir enviar.
	$wpdb->query( $wpdb->prepare( "DELETE FROM {$table} WHERE hour_utc < %s", gmdate( 'Y-m-d H:i:s', time() - 8 * DAY_IN_SECONDS ) ) );
	for ( $i = 0; $i < 20; $i++ ) {
		$hours = $wpdb->get_results( $wpdb->prepare( "SELECT hour_utc, COUNT(*) AS n FROM {$table} WHERE hour_utc < %s GROUP BY hour_utc ORDER BY hour_utc LIMIT 200", $now ) );
		if ( ! $hours ) {
			break;
		}
		$total = 0;
		$until = $hours[0]->hour_utc;
		foreach ( $hours as $hour ) {
			$total += (int) $hour->n;
			if ( $total > 500 && $hour->hour_utc !== $hours[0]->hour_utc ) {
				break;
			}
			$until = $hour->hour_utc;
		}
		$visits = array();
		foreach ( $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$table} WHERE hour_utc <= %s", $until ) ) as $row ) {
			$visits[] = array(
				'hour'    => str_replace( ' ', 'T', $row->hour_utc ) . 'Z',
				'bot'     => $row->bot,
				'path'    => $row->path,
				'status'  => (int) $row->status,
				'ip'      => $row->ip,
				'hits'    => (int) $row->hits,
				'last_at' => str_replace( ' ', 'T', $row->last_utc ) . 'Z',
			);
		}
		$response = moura_conector_post(
			MOURA_CONECTOR_BOTS_ENDPOINT,
			$key,
			wp_json_encode(
				array(
					'site_url' => home_url( '/' ),
					'visits'   => $visits,
				)
			)
		);
		if ( is_wp_error( $response ) || 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return ' As visitas de robôs de IA ficam para o próximo envio.';
		}
		$wpdb->query( $wpdb->prepare( "DELETE FROM {$table} WHERE hour_utc <= %s", $until ) );
		$sent += array_sum( wp_list_pluck( $visits, 'hits' ) );
	}
	// phpcs:enable
	return sprintf( ' Visitas de robôs de IA enviadas: %d.', $sent );
}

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

function moura_conector_post( $url, $key, $body ) {
	return wp_remote_post(
		$url,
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
	$response = moura_conector_post( MOURA_CONECTOR_ENDPOINT, $key, $body );

	if ( is_wp_error( $response ) ) {
		moura_conector_save_status( false, 'Sem resposta do Hub: ' . $response->get_error_message() );
		return;
	}
	$code  = (int) wp_remote_retrieve_response_code( $response );
	$reply = json_decode( wp_remote_retrieve_body( $response ), true );
	if ( 200 === $code && ! empty( $reply['ok'] ) ) {
		moura_conector_save_status( true, sprintf( 'O Hub recebeu %d itens.', count( $items ) ) . moura_conector_send_bots( $key ) );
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

/* ---------- Formulários no GA4 ---------- */

/** Nasce desligado. Não depende da chave do Hub: quem recebe o evento é o GA4 que já está no site. */
function moura_conector_forms() {
	$saved = get_option( MOURA_CONECTOR_FORMS );
	return ( is_array( $saved ) ? $saved : array() ) + array(
		'on'   => false,
		'skip' => array( '/trabalhe-conosco/', '/pesquisa-de-satisfacao/', 'SubscribeForm' ),
	);
}

/** Uma linha por item. Endereço vira só o caminho; o resto é nome ou ID de formulário. */
function moura_conector_clean_skip( $text ) {
	$items = array();
	foreach ( preg_split( '/\R/', $text ) as $line ) {
		$line = trim( wp_strip_all_tags( $line ) );
		if ( preg_match( '#^https?://#i', $line ) ) {
			$line = (string) wp_parse_url( $line, PHP_URL_PATH );
			$line = '' === $line ? '/' : $line;
		}
		if ( '' !== $line ) {
			$items[] = $line;
		}
	}
	return array_slice( array_values( array_unique( $items ) ), 0, 50 );
}

/** Envia generate_lead só depois do envio confirmado. Nome, e-mail e mensagem nunca vão ao Google. */
function moura_conector_forms_script() {
	$forms = moura_conector_forms();
	// Quem cuida do site não entra na conta.
	if ( ! $forms['on'] || current_user_can( 'edit_posts' ) ) {
		return;
	}
	?>
	<script id="moura-conector-formularios">
	(function () {
		var fora = <?php echo wp_json_encode( $forms['skip'], JSON_HEX_TAG | JSON_HEX_AMP ); ?> || [];

		// "/contato" e "/contato/" são a mesma página; "/contato/orcamento/" é outra.
		function caminho(p) {
			try { p = decodeURI(p); } catch (e) {}
			return p.toLowerCase().replace(/\/+$/, '') + '/';
		}
		function avisar(origem, formulario) {
			var pagina = caminho(location.pathname);
			var ignorar = fora.some(function (item) {
				return item.charAt(0) === '/' ? caminho(item) === pagina : item === formulario;
			});
			if (ignorar || typeof window.gtag !== 'function') return;
			window.gtag('event', 'generate_lead', { form_origem: origem, form_nome: formulario });
		}

		// Contact Form 7: só dispara depois que o WordPress aceitou o e-mail.
		document.addEventListener('wpcf7mailsent', function (e) {
			avisar('contact-form-7', String((e.detail && e.detail.contactFormId) || ''));
		});

		// Elementor Pro: usa um evento do jQuery, que pode carregar depois.
		var ligado = false;
		function ligarElementor() {
			if (ligado || !window.jQuery) return;
			ligado = true;
			window.jQuery(document).on('submit_success', '.elementor-form', function () {
				avisar('elementor', this.getAttribute('name') || '');
			});
		}
		ligarElementor();
		window.addEventListener('load', ligarElementor);
	})();
	</script>
	<?php
}
add_action( 'wp_footer', 'moura_conector_forms_script', 99 );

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

function moura_conector_handle_forms() {
	moura_conector_guard( 'moura_conector_forms' );
	$skip = isset( $_POST['moura_skip'] ) && is_string( $_POST['moura_skip'] ) ? wp_unslash( $_POST['moura_skip'] ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput -- limpa linha a linha abaixo.
	update_option(
		MOURA_CONECTOR_FORMS,
		array(
			'on'   => ! empty( $_POST['moura_forms_on'] ),
			'skip' => moura_conector_clean_skip( $skip ),
		),
		true
	);
	wp_safe_redirect( moura_conector_page_url( array( 'aviso' => 'formularios' ) ) );
	exit;
}
add_action( 'admin_post_moura_conector_forms', 'moura_conector_handle_forms' );

function moura_conector_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$key     = (string) get_option( MOURA_CONECTOR_KEY, '' );
	$status  = get_option( MOURA_CONECTOR_STATUS );
	$forms   = moura_conector_forms();
	$notices = array(
		'formato' => array( 'error', 'Essa chave não tem o formato certo. Copie de novo no Hub.' ),
		'vazia'   => array( 'error', 'Cole a chave gerada no Hub antes de enviar.' ),
		'apagada' => array( 'success', 'Chave apagada deste site. Para bloqueá-la de vez, revogue também no Hub.' ),
		'formularios' => array( 'success', 'Medição de formulários salva. Se o site usa cache, limpe-o agora para valer em todas as páginas.' ),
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
		Conta também as visitas de robôs de IA (GPTBot, ClaudeBot...): página, hora e IP do robô, apagados daqui depois do envio.<br>
		Não recebe comandos, não pede senha de administrador e não altera o conteúdo das páginas nem as configurações do site.</p>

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

		<h2>Formulários no GA4</h2>
		<p>Avisa o Google Analytics quando um formulário do Contact Form 7 ou do Elementor Pro é enviado de verdade (evento <code>generate_lead</code>).<br>
		Não manda nome, e-mail nem mensagem. Precisa do GA4 já instalado no site. Quem está logado como editor não é contado.</p>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="moura_conector_forms">
			<?php wp_nonce_field( 'moura_conector_forms' ); ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row">Medição</th>
					<td><label><input type="checkbox" name="moura_forms_on" value="1" <?php checked( $forms['on'] ); ?>> Medir formulários enviados</label></td>
				</tr>
				<tr>
					<th scope="row"><label for="moura_skip">O que não contar</label></th>
					<td>
						<textarea id="moura_skip" name="moura_skip" rows="5" class="regular-text code"><?php echo esc_textarea( implode( "\n", $forms['skip'] ) ); ?></textarea>
						<p class="description">Um item por linha: endereço da página (<code>/trabalhe-conosco/</code>), nome do formulário no Elementor ou número do formulário no Contact Form 7.</p>
					</td>
				</tr>
			</table>
			<?php submit_button( 'Salvar medição', 'secondary' ); ?>
		</form>
	</div>
	<?php
}
