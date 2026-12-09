/* Ligação do ERP com o Supabase.
   Estes dois valores são PÚBLICOS por natureza (ficam no navegador de quem usa).
   A proteção dos dados está nas regras do banco (supabase/schema.sql).
   NUNCA coloque aqui a chave "secret" / "service_role" nem a senha do banco.
   Com a chave vazia, o sistema abre no modo demonstração (dados só no navegador). */
window.CONECTAR_NUVEM = {
  url: 'https://flcjhlniltdnnqrxwesj.supabase.co',
  chave: ''   // cole aqui a "Publishable key" (sb_publishable_...) ou a "anon key"
};
