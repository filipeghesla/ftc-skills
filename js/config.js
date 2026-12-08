// ============================================================
// Configuração do FTC Skills
// Preencha com os dados do seu projeto Supabase
// (Supabase → Project Settings → API).
// Enquanto estiver vazio, o site abre em MODO DEMONSTRAÇÃO
// com dados fictícios, só para visualizar.
// ============================================================
window.FTC_CONFIG = {
  SUPABASE_URL: '',        // ex.: 'https://abcdefgh.supabase.co'
  SUPABASE_ANON_KEY: '',   // chave "anon public" (pode ficar pública)

  // Datas do torneio (horário de Brasília)
  SEASON_START: '2026-12-01',
  DEADLINE: '2027-03-11T23:59:59-03:00', // também definido em supabase/schema.sql
  WEEKLY_LIMIT: 3,                        // também definido em supabase/schema.sql

  // Premiação (só equipes do Brasil são elegíveis)
  MONTHLY_PRIZE: 'Voucher de R$ 200 na StemOS + destaque nas redes sociais',
  PRIZE_MONTHS: ['2026-12', '2027-01', '2027-02'],   // meses com prêmio de líder do mês
  FINAL_PRIZES: ['R$ 1.000', 'R$ 500', 'R$ 300'],    // vouchers StemOS para 1º, 2º e 3º no prazo final
  INSTAGRAM_URL: '', // ex.: 'https://instagram.com/seu_perfil'
};
