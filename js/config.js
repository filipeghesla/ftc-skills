// ============================================================
// Configuração do FTC Skills
// Preencha com os dados do seu projeto Supabase
// (Supabase → Project Settings → API Keys → Publishable key).
// Enquanto estiver vazio, o site abre em MODO DEMONSTRAÇÃO
// com dados fictícios, só para visualizar.
// ============================================================
window.FTC_CONFIG = {
  SUPABASE_URL: 'https://sdppvcwafgrjidfnxrvo.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_BwJDcwLAJqYqq63WRCzzOg_3YfH5AW1', // chave publishable (pode ficar pública)

  // Datas do torneio (horário de Brasília)
  SEASON_START: '2026-12-01',
  DEADLINE: '2027-03-11T23:59:59-03:00', // também definido em supabase/schema.sql
  WEEKLY_LIMIT: 3,                        // também definido em supabase/schema.sql

  // Premiação (só equipes do Brasil são elegíveis)
  MONTHLY_PRIZE: 'Voucher de R$ 200 na stemOS + destaque nas redes sociais',
  PRIZE_MONTHS: ['2026-12', '2027-01', '2027-02'],   // meses com prêmio de líder do mês
  FINAL_PRIZES: ['R$ 1.000', 'R$ 500', 'R$ 300'],   // vouchers stemOS para 1º, 2º e 3º no prazo final
  AUTO_PRIZE: 'R$ 300',                             // melhor pontuação de autônomo no prazo final
  FINAL_EXTRAS: 'troféu',                           // além do voucher, para os 4 premiados finais (top 3 + autônomo)
  WINNER_EXTRA: 'orange banner FTC',                // só para o 1º lugar do ranking Brasil final
  INSTAGRAM_URL: '', // ex.: 'https://instagram.com/seu_perfil'
};
