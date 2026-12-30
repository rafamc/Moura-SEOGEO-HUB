<?php
/**
 * Moura: medir formulários no GA4.
 *
 * Envia o evento generate_lead só quando o formulário confirma o envio
 * (Contact Form 7 ou Elementor Pro). Não manda nome, e-mail nem mensagem ao Google.
 *
 * Onde colar: plugin WPCode > Adicionar snippet > PHP, "Executar em todos os lugares".
 * No WPCode, cole sem a primeira linha (<?php).
 * Precisa do GA4 já instalado no site (ex.: Site Kit).
 * O Moura Conector 1.2 já faz isto: use um ou outro, nunca os dois, senão conta em dobro.
 */
add_action( 'wp_footer', function () {
	// Páginas cujo formulário não é pedido de cliente. Ajuste para cada site.
	$paginas_fora = array( '/trabalhe-conosco/', '/pesquisa-de-satisfacao/' );
	// Formulários do Elementor que não são contato (campo "Nome do formulário").
	$formularios_fora = array( 'SubscribeForm' );

	// Quem cuida do site não entra na conta.
	if ( current_user_can( 'edit_posts' ) ) {
		return;
	}
	?>
	<script>
	(function () {
		var paginasFora = <?php echo wp_json_encode( $paginas_fora ); ?>;
		var formulariosFora = <?php echo wp_json_encode( $formularios_fora ); ?>;

		function avisar(origem, formulario) {
			var pagina = location.pathname;
			if (paginasFora.some(function (p) { return pagina.indexOf(p) !== -1; })) return;
			if (formulariosFora.indexOf(formulario) !== -1) return;
			if (typeof window.gtag !== 'function') return;
			window.gtag('event', 'generate_lead', { form_origem: origem, form_nome: formulario });
		}

		// Contact Form 7: só dispara depois que o e-mail foi aceito para envio.
		document.addEventListener('wpcf7mailsent', function (e) {
			avisar('contact-form-7', String((e.detail && e.detail.contactFormId) || ''));
		});

		// Elementor Pro: usa um evento do jQuery, que pode carregar depois.
		function ligarElementor() {
			if (!window.jQuery || ligarElementor.feito) return;
			ligarElementor.feito = true;
			window.jQuery(document).on('submit_success', '.elementor-form', function () {
				avisar('elementor', this.getAttribute('name') || '');
			});
		}
		ligarElementor();
		window.addEventListener('load', ligarElementor);
	})();
	</script>
	<?php
}, 99 );
