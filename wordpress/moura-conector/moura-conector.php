<?php
/**
 * Plugin Name: Moura Conector
 * Description: Envia ao Moura Hub a lista de plugins, temas e versões deste site e conta as visitas de robôs de IA. Se você ligar, mede no GA4 os formulários enviados e soma até onde as pessoas rolam e em que tipo de botão clicam. Também pode registrar no Hub quem enviou o formulário do site. Não recebe comandos.
 * Version: 1.4.0
 * Requires at least: 5.3
 * Requires PHP: 7.0
 * Author: Moura Digital
 * Author URI: https://rafaelmoura.net
 * License: GPL-2.0-or-later
 * Update URI: false
 */

defined( 'ABSPATH' ) || exit;

define( 'MOURA_CONECTOR_VERSION', '1.4.0' );
// Fixo no código de propósito: nenhuma opção do site consegue desviar a lista ou a chave.
define( 'MOURA_CONECTOR_ENDPOINT', 'https://hub.rafaelmoura.net/api/conector/inventario' );
define( 'MOURA_CONECTOR_BOTS_ENDPOINT', 'https://hub.rafaelmoura.net/api/conector/robos' );
define( 'MOURA_CONECTOR_READING_ENDPOINT', 'https://hub.rafaelmoura.net/api/conector/leitura' );
define( 'MOURA_CONECTOR_LEADS_ENDPOINT', 'https://hub.rafaelmoura.net/api/conector/leads' );

const MOURA_CONECTOR_KEY    = 'moura_conector_key';
const MOURA_CONECTOR_STATUS = 'moura_conector_status';
const MOURA_CONECTOR_DAILY  = 'moura_conector_daily';
const MOURA_CONECTOR_SOON   = 'moura_conector_soon';
const MOURA_CONECTOR_TABLE  = 'moura_conector_table';
const MOURA_CONECTOR_FORMS  = 'moura_conector_forms';
const MOURA_CONECTOR_READING = 'moura_conector_reading';
const MOURA_CONECTOR_LEADS   = 'moura_conector_leads';
const MOURA_CONECTOR_LEADS_STATE = 'moura_conector_leads_state';
const MOURA_CONECTOR_LEADS_SEND  = 'moura_conector_leads_send';
// Campo invisível do formulário: pessoa não vê, robô preenche.
const MOURA_CONECTOR_TRAP = 'rm-website-hp';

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
	wp_clear_scheduled_hook( MOURA_CONECTOR_LEADS_SEND );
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

function moura_conector_reading_table() {
	global $wpdb;
	return $wpdb->prefix . 'moura_conector_leitura';
}

/** Tabelas pequenas, esvaziadas a cada envio. Atualizar o plugin não roda a ativação: por isso também no admin_init. */
function moura_conector_create_table() {
	global $wpdb;
	// 1 = robôs (versão 1.1); 2 = robôs e leitura (versão 1.3); 3 = mais a fila de leads (versão 1.4).
	if ( (int) get_option( MOURA_CONECTOR_TABLE ) >= 3 ) {
		return;
	}
	$table   = moura_conector_table();
	$reading = moura_conector_reading_table();
	$leads   = moura_conector_leads_table();
	// phpcs:disable WordPress.DB -- o nome da tabela não vem de fora.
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
	$ok = false !== $ok && false !== $wpdb->query( "CREATE TABLE IF NOT EXISTS {$reading} (
		id CHAR(32) NOT NULL PRIMARY KEY,
		day DATE NOT NULL,
		path VARCHAR(190) NOT NULL,
		device VARCHAR(10) NOT NULL,
		metric VARCHAR(20) NOT NULL,
		total INT UNSIGNED NOT NULL,
		KEY day (day)
	) " . $wpdb->get_charset_collate() );
	$ok = false !== $ok && false !== $wpdb->query( "CREATE TABLE IF NOT EXISTS {$leads} (
		id CHAR(36) NOT NULL PRIMARY KEY,
		created_utc DATETIME NOT NULL,
		name VARCHAR(200) NOT NULL,
		phone VARCHAR(60) NOT NULL,
		email VARCHAR(254) NOT NULL,
		company VARCHAR(200) NOT NULL,
		message TEXT NOT NULL,
		page VARCHAR(300) NOT NULL,
		mail_failed TINYINT UNSIGNED NOT NULL,
		refused TINYINT UNSIGNED NOT NULL,
		KEY created_utc (created_utc)
	) " . $wpdb->get_charset_collate() );
	// phpcs:enable
	if ( $ok ) {
		update_option( MOURA_CONECTOR_TABLE, 3, true );
	}
}

/** Visitas e somas não ficam no site mais que 8 dias, mesmo sem conseguir enviar. A fila de leads tem prazo próprio. */
function moura_conector_purge() {
	global $wpdb;
	$version = (int) get_option( MOURA_CONECTOR_TABLE );
	$limit   = time() - 8 * DAY_IN_SECONDS;
	// phpcs:disable WordPress.DB -- o nome da tabela não vem de fora.
	if ( $version >= 1 ) {
		$wpdb->query( $wpdb->prepare( 'DELETE FROM ' . moura_conector_table() . ' WHERE hour_utc < %s', gmdate( 'Y-m-d H:i:s', $limit ) ) );
	}
	if ( $version >= 2 ) {
		$wpdb->query( $wpdb->prepare( 'DELETE FROM ' . moura_conector_reading_table() . ' WHERE day < %s', wp_date( 'Y-m-d', $limit ) ) );
	}
	// phpcs:enable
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

/* ---------- Rolagem e cliques ---------- */

/** Nasce desligado. Sem a chave do Hub não há para onde enviar, então também não conta. */
function moura_conector_reading_on() {
	return get_option( MOURA_CONECTOR_READING ) && get_option( MOURA_CONECTOR_KEY ) && (int) get_option( MOURA_CONECTOR_TABLE ) >= 2;
}

/** Tudo o que pode ser contado. Fora desta lista nada é gravado. Ao mudar, mudar também src/lib/leitura.ts, no Hub. */
function moura_conector_metrics() {
	$metrics = array( 'visitas', 'rolagem', 'r25', 'r50', 'r75', 'r100', 'contato_tem', 'contato_visto' );
	foreach ( array( 'whatsapp', 'telefone', 'email', 'interno', 'externo', 'botao', 'imagem' ) as $type ) {
		foreach ( array( 'comeco', 'meio', 'fim', 'fixo' ) as $part ) {
			$metrics[] = "c_{$type}_{$part}";
		}
	}
	return $metrics;
}

/** Endereço oficial da página, sem nada do que o visitante digitou. Vazio = não medir. */
function moura_conector_page_path() {
	if ( is_404() || is_search() || is_preview() || is_feed() || is_embed() || post_password_required() ) {
		return '';
	}
	if ( is_front_page() ) {
		$url = home_url( '/' );
	} elseif ( ! get_option( 'permalink_structure' ) ) {
		return ''; // "/?p=12": sem o que vem depois do "?", todas as páginas virariam a inicial.
	} elseif ( is_singular() ) {
		$url = get_permalink( get_queried_object_id() );
	} else {
		$url = home_url( user_trailingslashit( '/' . $GLOBALS['wp']->request ) );
	}
	$path = (string) wp_parse_url( (string) $url, PHP_URL_PATH );
	$path = '' === $path ? '/' : $path;
	return strlen( $path ) <= 190 ? $path : '';
}

/** Prova que o endereço saiu deste site. Sem validade de propósito: a página pode ficar dias no cache. */
function moura_conector_sign( $path ) {
	return substr( hash_hmac( 'sha256', 'moura_conector_leitura|' . $path, wp_salt( 'auth' ) ), 0, 32 );
}

/** Igual para todos os visitantes: pode ficar no cache. Sem cookie, sem código de visitante, sem ler campos. */
function moura_conector_reading_script() {
	// Quem está logado não entra na conta.
	if ( is_user_logged_in() || ! moura_conector_reading_on() ) {
		return;
	}
	$path = moura_conector_page_path();
	if ( '' === $path ) {
		return;
	}
	$config = array(
		'url' => rest_url( 'moura-conector/v1/leitura' ),
		'p'   => $path,
		's'   => moura_conector_sign( $path ),
	);
	// Os atributos pedem aos plugins de cache para não adiar: adiado, perderia quem só olha e sai.
	?>
	<script id="moura-conector-leitura" data-no-optimize="1" data-no-defer="1" data-cfasync="false" nowprocket>
	(function () {
		var c = <?php echo wp_json_encode( $config, JSON_HEX_TAG | JSON_HEX_AMP ); ?>;
		var n = navigator, d = document, raiz = d.documentElement;
		if (!window.fetch || n.webdriver || n.doNotTrack === '1' || n.globalPrivacyControl) return;

		var aparelho = window.innerWidth < 768 ? 'celular' : 'computador';
		var jaContou = {}, fila = [], valeu = false, mediu = false, relogio;

		// Cada item conta no máximo uma vez por visita.
		function contar(item) {
			if (!jaContou[item]) { jaContou[item] = 1; fila.push(item); }
		}
		function enviar() {
			if (!valeu || !fila.length) return;
			var corpo = JSON.stringify({ p: c.p, s: c.s, d: aparelho, m: fila });
			fila = [];
			fetch(c.url, {
				method: 'POST', body: corpo, keepalive: true, credentials: 'omit',
				headers: { 'Content-Type': 'application/json' }
			}).catch(function () {});
		}
		function valer() {
			valeu = true;
			contar('visitas');
		}

		function altura() { return Math.max(raiz.scrollHeight, d.body.scrollHeight); }
		function medir() {
			if (!mediu) return;
			var chegou = (window.pageYOffset + window.innerHeight + 2) / altura();
			[25, 50, 75, 100].forEach(function (p) { if (chegou >= p / 100) contar('r' + p); });
		}

		// Botão flutuante ou topo que acompanha a tela: não tem "parte da página".
		function fixo(el) {
			for (; el && el !== d.body; el = el.parentElement) {
				var pos = getComputedStyle(el).position;
				if (pos === 'fixed' || pos === 'sticky') return true;
			}
			return false;
		}
		function semWww(h) { return h.replace(/^www\./, ''); }
		function tipoDoLink(a) {
			var p = a.protocol, h = a.hostname;
			if (p === 'whatsapp:' || h === 'wa.me' || /(^|\.)whatsapp\.com$/.test(h)) return 'whatsapp';
			if (p === 'tel:' || p === 'sms:') return 'telefone';
			if (p === 'mailto:') return 'email';
			if (p !== 'http:' && p !== 'https:') return 'botao';
			if (semWww(h) !== semWww(location.hostname)) return 'externo';
			// Âncora na própria página ou foto que só amplia: funciona como botão.
			if (a.pathname === location.pathname && a.hash) return 'botao';
			return /\.(jpe?g|png|webp|gif|avif|svg)$/i.test(a.pathname) ? 'botao' : 'interno';
		}

		// Primeiro ponto de contato no conteúdo: WhatsApp, telefone, e-mail, página de contato ou formulário.
		function acharContato() {
			var lista = d.querySelectorAll('a[href], form.wpcf7-form, form.elementor-form');
			for (var i = 0; i < lista.length; i++) {
				var el = lista[i];
				if (el.tagName === 'A') {
					var t = tipoDoLink(el);
					var serve = t === 'whatsapp' || t === 'telefone' || t === 'email' ||
						(t === 'interno' && /contat|contact|orcament|agend|book/i.test(el.pathname));
					if (!serve) continue;
				}
				if (!el.getClientRects().length || el.closest('header, footer, nav') || fixo(el)) continue;
				return el;
			}
			return null;
		}

		function comecarRolagem() {
			// Só depois de carregar: antes das imagens a página parece menor do que é.
			if (altura() > window.innerHeight * 1.2) {
				mediu = true;
				contar('rolagem');
				medir();
				var espera = false;
				window.addEventListener('scroll', function () {
					if (espera) return;
					espera = true;
					setTimeout(function () { espera = false; medir(); }, 150);
				}, { passive: true });
			}
			var contato = window.IntersectionObserver && acharContato();
			if (contato) {
				contar('contato_tem');
				var olho = new IntersectionObserver(function (vistos) {
					if (vistos.some(function (v) { return v.isIntersecting; })) { contar('contato_visto'); olho.disconnect(); }
				}, { rootMargin: '0px 0px -40px 0px' });
				olho.observe(contato);
			}
			ligarRelogio();
		}

		// Menos de 3 segundos com a página aberta não é visita, a não ser que a pessoa clique.
		function ligarRelogio() {
			clearTimeout(relogio);
			if (!valeu && d.visibilityState === 'visible') relogio = setTimeout(valer, 3000);
		}

		d.addEventListener('click', function (e) {
			var alvo = e.target;
			// Nada de formulário: nem campo, nem botão de enviar.
			if (!e.isTrusted || !alvo || !alvo.closest || alvo.closest('form, input, textarea, select, label, [contenteditable]')) return;
			var el = alvo.closest('a[href], button, [role="button"]'), tipo;
			if (el) tipo = el.tagName === 'A' && typeof el.href === 'string' ? tipoDoLink(el) : 'botao';
			else if (alvo.tagName === 'IMG' && getComputedStyle(alvo).cursor !== 'pointer') { el = alvo; tipo = 'imagem'; }
			else return;
			var onde = (el.getBoundingClientRect().top + window.pageYOffset) / altura();
			var parte = fixo(el) ? 'fixo' : onde < 1 / 3 ? 'comeco' : onde < 2 / 3 ? 'meio' : 'fim';
			valer();
			contar('c_' + tipo + '_' + parte);
		}, true);

		d.addEventListener('visibilitychange', function () {
			if (d.visibilityState === 'hidden') { clearTimeout(relogio); medir(); enviar(); }
			else ligarRelogio();
		});
		window.addEventListener('pagehide', enviar);
		if (d.readyState === 'complete') comecarRolagem();
		else window.addEventListener('load', comecarRolagem);
	})();
	</script>
	<?php
}
add_action( 'wp_footer', 'moura_conector_reading_script', 99 );

function moura_conector_reading_route() {
	if ( ! moura_conector_reading_on() ) {
		return;
	}
	register_rest_route(
		'moura-conector/v1',
		'/leitura',
		array(
			'methods'             => 'POST',
			'callback'            => 'moura_conector_reading_receive',
			'permission_callback' => '__return_true', // Aberta como um contador: só soma itens de uma lista fixa.
		)
	);
}
add_action( 'rest_api_init', 'moura_conector_reading_route' );

/** Só soma. Não lê nem grava o IP. */
function moura_conector_reading_receive( $request ) {
	global $wpdb;
	$body = $request->get_body();
	$data = strlen( $body ) <= 2000 ? json_decode( $body, true ) : null;
	$path = isset( $data['p'] ) && is_string( $data['p'] ) ? $data['p'] : '';
	$sign = isset( $data['s'] ) && is_string( $data['s'] ) ? $data['s'] : '';
	$device = isset( $data['d'] ) ? $data['d'] : '';
	$sent   = isset( $data['m'] ) && is_array( $data['m'] ) ? array_filter( $data['m'], 'is_string' ) : array();
	$items  = array_unique( array_intersect( $sent, moura_conector_metrics() ) );
	if ( '' === $path || ! hash_equals( moura_conector_sign( $path ), $sign ) || ! in_array( $device, array( 'celular', 'computador' ), true ) || ! $items ) {
		return new WP_REST_Response( null, 400 );
	}
	if ( preg_match( '/bot|crawl|spider|slurp|headless|lighthouse/i', (string) $request->get_header( 'user_agent' ) ) ) {
		return new WP_REST_Response( null, 204 );
	}

	$table = moura_conector_reading_table();
	$day   = wp_date( 'Y-m-d' );
	// phpcs:disable WordPress.DB -- o nome da tabela não vem de fora.
	// Teto por minuto para o site todo. Sem IP não dá para barrar uma pessoa só.
	$minute = md5( 'teto|' . gmdate( 'YmdHi' ) );
	$wpdb->query( $wpdb->prepare( "INSERT INTO {$table} (id, day, path, device, metric, total) VALUES (%s, %s, '', '', 'teto', 1) ON DUPLICATE KEY UPDATE total = total + 1", $minute, $day ) );
	if ( (int) $wpdb->get_var( $wpdb->prepare( "SELECT total FROM {$table} WHERE id = %s", $minute ) ) > 300 ) {
		return new WP_REST_Response( null, 429 );
	}
	$rows = array();
	foreach ( $items as $metric ) {
		$rows[] = $wpdb->prepare( '(%s, %s, %s, %s, %s, 1)', md5( implode( '|', array( $day, $path, $device, $metric ) ) ), $day, $path, $device, $metric );
	}
	$ok = $wpdb->query( "INSERT INTO {$table} (id, day, path, device, metric, total) VALUES " . implode( ',', $rows ) . ' ON DUPLICATE KEY UPDATE total = total + 1' );
	// phpcs:enable
	return new WP_REST_Response( null, false === $ok ? 500 : 204 );
}

/** Envia só dias já encerrados e apaga o que o Hub confirmou. Repetir manda o mesmo total: o Hub não soma de novo. */
function moura_conector_send_reading( $key ) {
	global $wpdb;
	if ( (int) get_option( MOURA_CONECTOR_TABLE ) < 2 ) {
		return '';
	}
	$table  = moura_conector_reading_table();
	$today  = wp_date( 'Y-m-d' );
	$visits = 0;
	// phpcs:disable WordPress.DB -- o nome da tabela não vem de fora.
	$wpdb->query( $wpdb->prepare( "DELETE FROM {$table} WHERE metric = 'teto' AND day < %s", $today ) );
	for ( $i = 0; $i < 40; $i++ ) {
		$rows = $wpdb->get_results( $wpdb->prepare( "SELECT id, day, path, device, metric, total FROM {$table} WHERE day < %s ORDER BY day, id LIMIT 500", $today ), ARRAY_A );
		if ( ! $rows ) {
			break;
		}
		$ids = array();
		foreach ( $rows as &$row ) {
			$ids[]        = $row['id'];
			$row['total'] = (int) $row['total'];
			$visits      += 'visitas' === $row['metric'] ? $row['total'] : 0;
			unset( $row['id'] );
		}
		unset( $row );
		$response = moura_conector_post(
			MOURA_CONECTOR_READING_ENDPOINT,
			$key,
			wp_json_encode(
				array(
					'site_url' => home_url( '/' ),
					'rows'     => $rows,
				)
			)
		);
		if ( is_wp_error( $response ) || 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return ' A rolagem e os cliques ficam para o próximo envio.';
		}
		$wpdb->query( $wpdb->prepare( "DELETE FROM {$table} WHERE id IN (" . implode( ',', array_fill( 0, count( $ids ), '%s' ) ) . ')', $ids ) );
	}
	// phpcs:enable
	return $visits ? sprintf( ' Visitas com rolagem e cliques enviadas: %d.', $visits ) : '';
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
	moura_conector_purge();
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
		moura_conector_save_status( true, sprintf( 'O Hub recebeu %d itens.', count( $items ) ) . moura_conector_send_bots( $key ) . moura_conector_send_reading( $key ) );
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

/* ---------- Leads no Moura Hub ---------- */

/** Nasce desligado. form = número do Contact Form 7; os outros guardam o nome do campo de cada dado. */
function moura_conector_leads() {
	$saved = get_option( MOURA_CONECTOR_LEADS );
	return ( is_array( $saved ) ? $saved : array() ) + array(
		'on'      => false,
		'form'    => 0,
		'name'    => '',
		'phone'   => '',
		'email'   => '',
		'company' => '',
		'message' => '',
	);
}

/** Situação da entrega. Nunca guarda dado de quem enviou o formulário. */
function moura_conector_leads_state() {
	$saved = get_option( MOURA_CONECTOR_LEADS_STATE );
	return ( is_array( $saved ) ? $saved : array() ) + array(
		'hub_on'   => null,
		'mode'     => '',
		'mode_at'  => 0,
		'error'    => '',
		'error_at' => 0,
		'last_ok'  => 0,
		'fails'    => 0,
	);
}

function moura_conector_leads_update( $changes ) {
	update_option( MOURA_CONECTOR_LEADS_STATE, $changes + moura_conector_leads_state(), false );
}

function moura_conector_leads_error( $message ) {
	moura_conector_leads_update(
		array(
			'error'    => sanitize_text_field( $message ),
			'error_at' => time(),
		)
	);
}

function moura_conector_leads_table() {
	global $wpdb;
	return $wpdb->prefix . 'moura_conector_leads';
}

function moura_conector_leads_ready() {
	return (int) get_option( MOURA_CONECTOR_TABLE ) >= 3;
}

/** Quantos aguardam entrega e quantos o Hub recusou. */
function moura_conector_leads_count() {
	global $wpdb;
	$count = array( 'waiting' => 0, 'refused' => 0 );
	if ( moura_conector_leads_ready() ) {
		// phpcs:ignore WordPress.DB -- o nome da tabela não vem de fora.
		$row = $wpdb->get_row( 'SELECT COUNT(*) AS total, SUM(refused) AS refused FROM ' . moura_conector_leads_table() );
		if ( $row ) {
			$count['refused'] = (int) $row->refused;
			$count['waiting'] = (int) $row->total - $count['refused'];
		}
	}
	return $count;
}

/** Só "completo" se o Hub confirmou há menos de 48 horas. Na dúvida, mínimo. */
function moura_conector_leads_full() {
	$state = moura_conector_leads_state();
	return 'completo' === $state['mode'] && $state['mode_at'] > time() - 2 * DAY_IN_SECONDS;
}

function moura_conector_leads_sent( $contact_form ) {
	moura_conector_leads_capture( $contact_form, false );
}
add_action( 'wpcf7_mail_sent', 'moura_conector_leads_sent' );

function moura_conector_leads_failed( $contact_form ) {
	moura_conector_leads_capture( $contact_form, true );
}
add_action( 'wpcf7_mail_failed', 'moura_conector_leads_failed' );

/** Roda dentro do envio do formulário: só grava aqui no site. Nenhum erro pode chegar ao visitante. */
function moura_conector_leads_capture( $contact_form, $mail_failed ) {
	global $wpdb;
	// Sem isto, uma falha ao gravar escreveria no log do PHP a consulta inteira, com nome e telefone.
	$quiet = $wpdb->suppress_errors( true );
	try {
		moura_conector_leads_store( $contact_form, $mail_failed );
	} catch ( Throwable $e ) {
		// O texto do erro fica de fora: poderia trazer dado de quem enviou.
		moura_conector_leads_error( 'Um envio do formulário não pôde ser guardado. Ele está no e-mail do site.' );
	}
	$wpdb->suppress_errors( $quiet );
}

function moura_conector_leads_store( $contact_form, $mail_failed ) {
	global $wpdb;
	$config = moura_conector_leads();
	if ( ! $config['on'] || (int) $contact_form->id() !== (int) $config['form'] || ! get_option( MOURA_CONECTOR_KEY ) || ! moura_conector_leads_ready() ) {
		return;
	}
	$submission = WPCF7_Submission::get_instance();
	if ( ! $submission ) {
		return;
	}
	$posted = (array) $submission->get_posted_data();
	// Campo escondido que só robô preenche. Pode ser HTML solto no formulário, fora dos campos do Contact Form 7.
	$trap = isset( $_POST[ MOURA_CONECTOR_TRAP ] ) ? wp_unslash( $_POST[ MOURA_CONECTOR_TRAP ] ) : ''; // phpcs:ignore WordPress.Security -- só confere se veio vazio.
	if ( '' !== moura_conector_leads_text( $trap, 10 ) || ( isset( $posted[ MOURA_CONECTOR_TRAP ] ) && '' !== moura_conector_leads_text( $posted[ MOURA_CONECTOR_TRAP ], 10 ) ) ) {
		return;
	}

	$full = moura_conector_leads_full();
	$row  = array();
	foreach ( array( 'name' => 200, 'phone' => 60, 'email' => 254, 'company' => 200, 'message' => 4000 ) as $item => $max ) {
		$field        = $config[ $item ];
		$allowed      = $full || ! in_array( $item, array( 'company', 'message' ), true );
		$row[ $item ] = $allowed && '' !== $field && isset( $posted[ $field ] ) ? moura_conector_leads_text( $posted[ $field ], $max ) : '';
	}
	// Só o caminho: o que vem depois do "?" pode ter dado pessoal.
	$row['page'] = $full ? moura_conector_leads_text( (string) wp_parse_url( (string) $submission->get_meta( 'url' ), PHP_URL_PATH ), 300 ) : '';
	if ( '' === $row['phone'] && '' === $row['email'] ) {
		moura_conector_leads_error( 'Um envio chegou sem telefone e sem e-mail e não entrou na fila. Confira os campos escolhidos.' );
		return;
	}

	$table = moura_conector_leads_table();
	// phpcs:disable WordPress.DB -- o nome da tabela não vem de fora.
	// Teto: ninguém enche o banco enviando o formulário sem parar.
	if ( (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$table}" ) >= 500 ) {
		moura_conector_leads_error( 'A fila está cheia (500). Os envios novos ficam só no e-mail do site.' );
		return;
	}
	// Banco antigo sem suporte a emoji: tira só o emoji, em vez de perder o contato.
	foreach ( $row as $column => $value ) {
		$clean          = '' === $value ? '' : $wpdb->strip_invalid_text_for_column( $table, $column, $value );
		$row[ $column ] = is_string( $clean ) ? $clean : '';
	}
	$row['id']          = wp_generate_uuid4();
	$row['created_utc'] = gmdate( 'Y-m-d H:i:s' );
	$row['mail_failed'] = $mail_failed ? 1 : 0;
	$row['refused']     = 0;
	if ( ! $wpdb->insert( $table, $row ) ) {
		moura_conector_leads_error( 'Um envio do formulário não pôde ser guardado. Ele está no e-mail do site.' );
		return;
	}
	// phpcs:enable
	// A entrega roda em outra chamada: quem preencheu o formulário não espera pelo Hub.
	moura_conector_leads_schedule( 0 );
	add_action( 'shutdown', 'moura_conector_leads_wake', PHP_INT_MAX );
}

/** Acorda o WP-Cron depois de fechar a resposta, nos servidores que permitem (LiteSpeed e PHP-FPM). */
function moura_conector_leads_wake() {
	if ( function_exists( 'litespeed_finish_request' ) ) {
		litespeed_finish_request();
	} elseif ( function_exists( 'fastcgi_finish_request' ) ) {
		fastcgi_finish_request();
	}
	spawn_cron();
}

/** Campo do Contact Form 7 pode vir como lista (seleção, caixas). */
function moura_conector_leads_text( $value, $max ) {
	$value = is_array( $value ) ? implode( ', ', array_filter( $value, 'is_scalar' ) ) : $value;
	return is_scalar( $value ) ? trim( mb_substr( trim( wp_check_invalid_utf8( (string) $value, true ) ), 0, $max ) ) : '';
}

function moura_conector_leads_schedule( $delay ) {
	wp_clear_scheduled_hook( MOURA_CONECTOR_LEADS_SEND );
	wp_schedule_single_event( time() + $delay, MOURA_CONECTOR_LEADS_SEND );
}

/** Prazo próprio, separado dos 8 dias das visitas e da rolagem. */
function moura_conector_leads_purge() {
	global $wpdb;
	if ( moura_conector_leads_ready() ) {
		// phpcs:ignore WordPress.DB -- o nome da tabela não vem de fora.
		$wpdb->query( $wpdb->prepare( 'DELETE FROM ' . moura_conector_leads_table() . ' WHERE created_utc < %s', gmdate( 'Y-m-d H:i:s', time() - 30 * DAY_IN_SECONDS ) ) );
	}
}

/** Devolve a resposta do Hub ou o texto do erro. Lista vazia = só pergunta se está ligado e qual é o modo. */
function moura_conector_leads_ask( $key, $leads ) {
	$response = moura_conector_post(
		MOURA_CONECTOR_LEADS_ENDPOINT,
		$key,
		wp_json_encode(
			array(
				'site_url' => home_url( '/' ),
				'leads'    => $leads,
			)
		)
	);
	if ( is_wp_error( $response ) ) {
		return 'Sem resposta do Hub: ' . $response->get_error_message();
	}
	$code  = (int) wp_remote_retrieve_response_code( $response );
	$reply = json_decode( wp_remote_retrieve_body( $response ), true );
	if ( 200 === $code && isset( $reply['ok'], $reply['ligado'], $reply['modo'], $reply['recebidos'], $reply['recusados'] ) && true === $reply['ok'] && is_bool( $reply['ligado'] ) && is_array( $reply['recebidos'] ) && is_array( $reply['recusados'] ) ) {
		return $reply;
	}
	$message = isset( $reply['error'] ) && is_string( $reply['error'] ) ? $reply['error'] : 'O Hub não aceitou a entrega.';
	return sprintf( '%s (código %d)', $message, $code );
}

/** Aplica o que o Hub respondeu. false = registro desligado lá: a fila é apagada e nada mais é enviado. */
function moura_conector_leads_apply( $reply ) {
	global $wpdb;
	$table = moura_conector_leads_table();
	$mode  = 'completo' === $reply['modo'] ? 'completo' : 'minimo';
	moura_conector_leads_update(
		array(
			'hub_on'  => $reply['ligado'],
			'mode'    => $mode,
			'mode_at' => time(),
		)
	);
	// phpcs:disable WordPress.DB -- o nome da tabela não vem de fora.
	if ( ! $reply['ligado'] ) {
		$wpdb->query( "DELETE FROM {$table}" );
		return false;
	}
	if ( 'completo' !== $mode ) {
		$wpdb->query( "UPDATE {$table} SET company = '', message = '', page = ''" );
	}
	// phpcs:enable
	return true;
}

/** Pergunta primeiro, sem dado pessoal; depois entrega de 10 em 10 e apaga só o que o Hub confirmou. */
function moura_conector_leads_deliver() {
	global $wpdb;
	moura_conector_leads_purge();
	$key    = get_option( MOURA_CONECTOR_KEY );
	$config = moura_conector_leads();
	$count  = moura_conector_leads_count();
	if ( ! $key || ! moura_conector_leads_ready() || ( ! $config['on'] && ! $count['waiting'] ) ) {
		return;
	}
	$table = moura_conector_leads_table();
	$reply = moura_conector_leads_ask( $key, array() );
	// phpcs:disable WordPress.DB -- o nome da tabela não vem de fora.
	for ( $i = 0; is_array( $reply ) && $i < 60; $i++ ) {
		if ( ! moura_conector_leads_apply( $reply ) ) {
			break;
		}
		$rows = $wpdb->get_results( "SELECT * FROM {$table} WHERE refused = 0 ORDER BY created_utc, id LIMIT 10" );
		if ( ! $rows ) {
			break;
		}
		$leads = array();
		foreach ( $rows as $row ) {
			$leads[] = array(
				'id'          => $row->id,
				'arrived_at'  => str_replace( ' ', 'T', $row->created_utc ) . 'Z',
				'name'        => $row->name,
				'phone'       => $row->phone,
				'email'       => $row->email,
				'company'     => $row->company,
				'message'     => $row->message,
				'page'        => $row->page,
				'mail_failed' => (bool) $row->mail_failed,
			);
		}
		$reply = moura_conector_leads_ask( $key, $leads );
		if ( ! is_array( $reply ) ) {
			break;
		}
		if ( ! $reply['ligado'] ) {
			continue; // Desligado no meio do caminho: a próxima volta apaga a fila.
		}
		$ids     = wp_list_pluck( $rows, 'id' );
		$done    = array_intersect( $ids, $reply['recebidos'] );
		$refused = array_intersect( $ids, $reply['recusados'] );
		foreach ( $done as $id ) {
			$wpdb->delete( $table, array( 'id' => $id ) );
		}
		foreach ( $refused as $id ) {
			$wpdb->update( $table, array( 'refused' => 1 ), array( 'id' => $id ) );
		}
		if ( ! $done && ! $refused ) {
			$reply = 'O Hub respondeu, mas não confirmou nenhum lead.';
		}
	}
	// phpcs:enable
	if ( is_array( $reply ) ) {
		moura_conector_leads_update( array( 'error' => '', 'error_at' => 0, 'fails' => 0, 'last_ok' => time() ) );
		return;
	}
	$state = moura_conector_leads_state();
	moura_conector_leads_error( $reply );
	moura_conector_leads_update( array( 'fails' => $state['fails'] + 1 ) );
	$count = moura_conector_leads_count();
	if ( $count['waiting'] ) {
		// 5 min, 15 min, 1 h, 3 h e, daí em diante, de 6 em 6 horas.
		$waits = array( 5, 15, 60, 180, 360 );
		moura_conector_leads_schedule( $waits[ min( $state['fails'], 4 ) ] * MINUTE_IN_SECONDS );
	}
}
add_action( MOURA_CONECTOR_LEADS_SEND, 'moura_conector_leads_deliver' );
// Uma vez por dia também: limpa o que venceu e confirma o modo no Hub.
add_action( MOURA_CONECTOR_DAILY, 'moura_conector_leads_deliver' );

/** Reativar o plugin retoma a entrega; o que passou de 30 dias é apagado antes. */
function moura_conector_leads_resume() {
	moura_conector_leads_purge();
	$count = moura_conector_leads_count();
	if ( $count['waiting'] ) {
		moura_conector_leads_schedule( 0 );
	}
}
register_activation_hook( __FILE__, 'moura_conector_leads_resume' );

/** Campos do formulário escolhido, lidos do próprio Contact Form 7. */
function moura_conector_leads_fields( $form_id ) {
	$form   = $form_id && function_exists( 'wpcf7_contact_form' ) ? wpcf7_contact_form( $form_id ) : null;
	$fields = array();
	foreach ( $form ? $form->scan_form_tags() : array() as $tag ) {
		if ( ! empty( $tag->name ) && MOURA_CONECTOR_TRAP !== $tag->name && ! in_array( $tag->basetype, array( 'file', 'acceptance', 'quiz', 'submit' ), true ) ) {
			$fields[ $tag->name ] = $tag->basetype;
		}
	}
	return $fields;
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
			if ( get_option( MOURA_CONECTOR_KEY ) !== $key ) {
				// Chave nova: o modo confirmado com a anterior não vale mais.
				moura_conector_leads_update( array( 'hub_on' => null, 'mode' => '', 'mode_at' => 0 ) );
			}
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

function moura_conector_handle_reading() {
	moura_conector_guard( 'moura_conector_reading' );
	update_option( MOURA_CONECTOR_READING, empty( $_POST['moura_reading_on'] ) ? 0 : 1, true );
	wp_safe_redirect( moura_conector_page_url( array( 'aviso' => 'leitura' ) ) );
	exit;
}
add_action( 'admin_post_moura_conector_reading', 'moura_conector_handle_reading' );

function moura_conector_handle_leads() {
	moura_conector_guard( 'moura_conector_leads' );
	// phpcs:disable WordPress.Security.NonceVerification -- conferido em moura_conector_guard.
	$before = moura_conector_leads();
	$form   = isset( $_POST['moura_leads_form'] ) ? absint( $_POST['moura_leads_form'] ) : 0;
	$fields = moura_conector_leads_fields( $form );
	$config = array(
		'on'   => false,
		'form' => $form,
	);
	foreach ( array( 'name', 'phone', 'email', 'company', 'message' ) as $item ) {
		$name            = isset( $_POST[ 'moura_leads_' . $item ] ) && is_string( $_POST[ 'moura_leads_' . $item ] ) ? sanitize_text_field( wp_unslash( $_POST[ 'moura_leads_' . $item ] ) ) : '';
		$config[ $item ] = isset( $fields[ $name ] ) ? $name : '';
	}
	$want = ! empty( $_POST['moura_leads_on'] );
	// phpcs:enable
	if ( $form !== (int) $before['form'] ) {
		// Outro formulário tem outros campos: escolhe-se de novo, com a captura desligada até lá.
		$config = array( 'name' => '', 'phone' => '', 'email' => '', 'company' => '', 'message' => '' ) + $config;
		$aviso  = $form ? 'leads_campos' : 'leads';
	} elseif ( $want && ( '' === $config['name'] || ( '' === $config['phone'] && '' === $config['email'] ) ) ) {
		$aviso = 'leads_faltam';
	} else {
		$config['on'] = $want;
		$aviso        = 'leads';
	}
	update_option( MOURA_CONECTOR_LEADS, $config, false );
	if ( $config['on'] ) {
		moura_conector_leads_deliver();
	}
	wp_safe_redirect( moura_conector_page_url( array( 'aviso' => $aviso ) ) . '#leads' );
	exit;
}
add_action( 'admin_post_moura_conector_leads', 'moura_conector_handle_leads' );

function moura_conector_handle_leads_now() {
	moura_conector_guard( 'moura_conector_leads_now' );
	moura_conector_leads_deliver();
	wp_safe_redirect( moura_conector_page_url() . '#leads' );
	exit;
}
add_action( 'admin_post_moura_conector_leads_now', 'moura_conector_handle_leads_now' );

function moura_conector_leads_section( $key, $format ) {
	$config = moura_conector_leads();
	$state  = moura_conector_leads_state();
	$count  = moura_conector_leads_count();
	$forms  = class_exists( 'WPCF7_ContactForm' ) ? WPCF7_ContactForm::find( array( 'posts_per_page' => 200 ) ) : array();
	$fields = moura_conector_leads_fields( $config['form'] );
	$items  = array(
		'name'    => array( 'Nome', '' ),
		'phone'   => array( 'Telefone', 'Telefone ou e-mail: pelo menos um.' ),
		'email'   => array( 'E-mail', '' ),
		'company' => array( 'Empresa', 'Só no modo completo.' ),
		'message' => array( 'Mensagem', 'Só no modo completo.' ),
	);
	?>
		<h2 id="leads">Leads no Moura Hub</h2>
		<p>Registra no Hub, em Leads, quem enviou o formulário escolhido (Contact Form 7).<br>
		O nome e o contato esperam aqui só até o Hub confirmar, por no máximo 30 dias. O e-mail do formulário continua igual.<br>
		Antes de entregar, pergunta ao Hub se o registro está ligado e o que pode guardar. Se estiver desligado lá, a fila é apagada sem enviar.</p>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="moura_conector_leads">
			<?php wp_nonce_field( 'moura_conector_leads' ); ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><label for="moura_leads_form">Formulário</label></th>
					<td>
						<?php if ( $forms ) : ?>
							<select id="moura_leads_form" name="moura_leads_form">
								<option value="0">Escolha</option>
								<?php foreach ( $forms as $form ) : ?>
									<option value="<?php echo esc_attr( $form->id() ); ?>" <?php selected( (int) $form->id(), (int) $config['form'] ); ?>><?php echo esc_html( $form->title() . ' (' . $form->id() . ')' ); ?></option>
								<?php endforeach; ?>
							</select>
							<p class="description">Trocou o formulário? Salve para ver os campos dele.</p>
						<?php else : ?>
							Nenhum formulário do Contact Form 7 neste site.
						<?php endif; ?>
					</td>
				</tr>
				<?php foreach ( $fields ? $items : array() as $item => $text ) : ?>
					<tr>
						<th scope="row"><label for="moura_leads_<?php echo esc_attr( $item ); ?>"><?php echo esc_html( $text[0] ); ?></label></th>
						<td>
							<select id="moura_leads_<?php echo esc_attr( $item ); ?>" name="moura_leads_<?php echo esc_attr( $item ); ?>">
								<option value="">Não usar</option>
								<?php foreach ( $fields as $name => $type ) : ?>
									<option value="<?php echo esc_attr( $name ); ?>" <?php selected( (string) $name, $config[ $item ] ); ?>><?php echo esc_html( $name . ' (' . $type . ')' ); ?></option>
								<?php endforeach; ?>
							</select>
							<?php if ( $text[1] ) : ?>
								<span class="description"><?php echo esc_html( $text[1] ); ?></span>
							<?php endif; ?>
						</td>
					</tr>
				<?php endforeach; ?>
				<?php if ( $fields ) : ?>
					<tr>
						<th scope="row">Registro</th>
						<td>
							<label><input type="checkbox" name="moura_leads_on" value="1" <?php checked( $config['on'] ); ?>> Registrar no Hub quem envia este formulário</label>
							<p class="description">Antes de ligar, inclua este registro na política de privacidade do site.</p>
						</td>
					</tr>
				<?php endif; ?>
				<tr>
					<th scope="row">Situação</th>
					<td>
						<?php if ( ! $key ) : ?>
							Guarde a chave do Hub, no alto desta página, para começar.
						<?php else : ?>
							<?php if ( null === $state['hub_on'] ) : ?>
								O Hub ainda não confirmou se o registro está ligado.
							<?php elseif ( ! $state['hub_on'] ) : ?>
								<strong>Desligado no Hub.</strong> Ligue em Leads, no botão Ajustes. Enquanto isso, os envios ficam só no e-mail do site.
							<?php else : ?>
								Ligado no Hub, no modo <?php echo moura_conector_leads_full() ? 'completo' : 'mínimo (só nome e contato)'; ?>.
							<?php endif; ?>
							<br>Aguardando entrega: <strong><?php echo esc_html( number_format_i18n( $count['waiting'] ) ); ?></strong>
							<?php if ( $count['refused'] ) : ?>
								<br>Recusados pelo Hub: <?php echo esc_html( number_format_i18n( $count['refused'] ) ); ?>. Eles continuam no e-mail do site.
							<?php endif; ?>
							<?php if ( $state['last_ok'] ) : ?>
								<br>Último contato com o Hub: <?php echo esc_html( wp_date( $format, $state['last_ok'] ) ); ?>
							<?php endif; ?>
							<br>Último erro: <?php echo $state['error'] ? esc_html( wp_date( $format, $state['error_at'] ) . '. ' . $state['error'] ) : 'nenhum'; ?>
						<?php endif; ?>
					</td>
				</tr>
			</table>
			<?php submit_button( 'Salvar leads', 'secondary' ); ?>
		</form>
		<?php if ( $key && $count['waiting'] ) : ?>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
				<input type="hidden" name="action" value="moura_conector_leads_now">
				<?php wp_nonce_field( 'moura_conector_leads_now' ); ?>
				<?php submit_button( 'Tentar entregar agora', 'secondary', 'submit', false ); ?>
			</form>
		<?php endif; ?>
	<?php
}

/** Visitas contadas hoje: mostra que a medição está funcionando antes do primeiro envio. */
function moura_conector_reading_today() {
	global $wpdb;
	// phpcs:ignore WordPress.DB -- o nome da tabela não vem de fora.
	return (int) $wpdb->get_var( $wpdb->prepare( 'SELECT SUM(total) FROM ' . moura_conector_reading_table() . " WHERE day = %s AND metric = 'visitas'", wp_date( 'Y-m-d' ) ) );
}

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
		'leads' => array( 'success', 'Leads: escolha salva. Veja a situação abaixo.' ),
		'leads_campos' => array( 'warning', 'Formulário escolhido. Agora diga qual campo é cada dado e ligue o registro.' ),
		'leads_faltam' => array( 'error', 'O registro ficou desligado: escolha o campo do nome e o do telefone ou do e-mail.' ),
		'leitura' => array( 'success', 'Rolagem e cliques: escolha salva. Se o site usa cache, limpe-o agora para valer em todas as páginas.' ),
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

		<h2>Rolagem e cliques</h2>
		<p>Soma, por página, até onde as visitas chegam e em que tipo de botão clicam (WhatsApp, telefone, link...), separando celular e computador.<br>
		Não usa cookie, não lê nem grava o IP, não lê o que é digitado e ignora cliques em formulários. Quem está logado não é contado.<br>
		Os totais do dia vão ao Hub no dia seguinte e são apagados daqui.</p>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="moura_conector_reading">
			<?php wp_nonce_field( 'moura_conector_reading' ); ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row">Medição</th>
					<td>
						<label><input type="checkbox" name="moura_reading_on" value="1" <?php checked( (bool) get_option( MOURA_CONECTOR_READING ) ); ?>> Medir rolagem e cliques</label>
						<p class="description">
							<?php if ( ! $key ) : ?>
								Só começa a contar depois que a chave do Hub for guardada acima.
							<?php elseif ( moura_conector_reading_on() ) : ?>
								Visitas contadas hoje: <?php echo esc_html( number_format_i18n( moura_conector_reading_today() ) ); ?>.
							<?php else : ?>
								Antes de ligar, inclua esta medição na política de privacidade do site.
							<?php endif; ?>
						</p>
					</td>
				</tr>
			</table>
			<?php submit_button( 'Salvar rolagem e cliques', 'secondary' ); ?>
		</form>

		<?php moura_conector_leads_section( $key, $format ); ?>
	</div>
	<?php
}
