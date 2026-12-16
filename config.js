// Endereço e chave pública do projeto no Supabase (Settings > API) do Nascer com Direitos.
// A chave "anon"/"publishable" pode ficar aqui: quem protege os dados são as regras de acesso do banco.
// NUNCA coloque aqui a chave "service_role".
//
// AMBIENTES
// - Produção: só nos endereços oficiais (www.nascercomdireitos.com.br e o GitHub Pages). Usa o banco real.
// - Teste: qualquer outro endereço (site de teste da Vercel, computador). Liga o modo TELAS FICTÍCIAS
//   (ficticio.js): dados inventados, guardados só no navegador, sem tocar no banco real.
//   O endereço do banco real nem chega a ser usado nesse modo.
(function(){
  var PRODUCAO = {
    url: 'https://rqgaliouhuulycbxxmjd.supabase.co',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJxZ2FsaW91aHV1bHljYnh4bWpkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE4MjU4OTIsImV4cCI6MjEwNzQwMTg5Mn0.Jgtz27iGOI9Vwt_4EXzbe6xuKEYKt5JjETO6Q9vgAuM'
  };
  var FICTICIO = {
    url: 'https://ficticio.invalid',
    key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJmaWN0aWNpbyIsInJvbGUiOiJhbm9uIn0.ficticio'
  };
  var h = String(location.hostname || '').toLowerCase();
  var oficial = /(^|\.)nascercomdireitos\.com\.br$/.test(h) || h === 'thiagolitaiff22.github.io';
  window.QE_AMBIENTE = oficial ? 'producao' : 'teste';
  window.QE_CONFIG = oficial ? PRODUCAO : FICTICIO;
  if (!oficial) document.write('<script src="ficticio.js"><\/script>');
})();
