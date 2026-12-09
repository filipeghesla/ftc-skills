(async () => {
  await initPage('leaderboard');
  $('#monthly-prize').textContent = CFG.MONTHLY_PRIZE;
  $('#auto-prize').textContent = CFG.AUTO_PRIZE;
  $('#final-extras').textContent = CFG.FINAL_EXTRAS;
  $('#winner-extra').textContent = CFG.WINNER_EXTRA;
  const medalColors = ['var(--gold)', 'var(--silver)', 'var(--bronze)'];
  $('#final-prize').innerHTML = CFG.FINAL_PRIZES.map((v, i) =>
    `<div><span class="m" style="background:${medalColors[i]}">${i + 1}</span><span class="v">${esc(v)}</span></div>`).join('');
  $('#cta-send').innerHTML = `${icon('upload')} Enviar vídeo`;
  $$('[data-icon]').forEach(b => b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon)));

  // contagem regressiva + anel de progresso da temporada
  const start = new Date(CFG.SEASON_START + 'T00:00:00-03:00');
  const tick = () => {
    const total = deadlineDate() - start, done = Date.now() - start;
    const pct = Math.max(0, Math.min(1, done / total));
    $('#ring-prog').setAttribute('stroke-dashoffset', (314.16 * (1 - pct)).toFixed(1));
    $('#ring-pct').textContent = `${Math.round(pct * 100)}%`;
    const days = Math.max(0, Math.ceil((deadlineDate() - Date.now()) / 864e5));
    $('#days-left').innerHTML = `${days}<small>${days === 1 ? 'dia' : 'dias'}</small>`;
    $('#countdown').textContent = isClosed() ? 'Envios encerrados' : `Faltam ${countdownText()} para o fim dos envios`;
  };
  tick(); setInterval(tick, 60000);

  // meses do torneio (do início até hoje / prazo final)
  const nowP = brtParts();
  const allMonths = CFG.PRIZE_MONTHS.map(s => { const [y, m] = s.split('-').map(Number); return { y, m: m - 1 }; });
  const started = allMonths.filter(({ y, m }) => y < nowP.y || (y === nowP.y && m <= nowP.m));
  const months = started.length ? started : allMonths.slice(0, 1);
  let month = months[months.length - 1];
  const chips = $('#month-chips');
  const renderChips = () => {
    chips.innerHTML = months.map(({ y, m }) =>
      `<button class="chip ${y === month.y && m === month.m ? 'active' : ''}" data-ym="${y}-${m}">${icon('calendar')} ${MONTHS[m]} ${y}</button>`).join('');
  };

  let rows = [];
  let tab = 'br';
  let query = '';
  let expanded = false;
  const PAGE = 20;   // quantas posições aparecem antes do "Mostrar mais"
  const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const board = $('#board');

  try {
    rows = await fetchApproved();
  } catch (e) {
    board.innerHTML = `<div class="alert error">Não foi possível carregar o ranking: ${esc(e.message)}</div>`;
    return;
  }

  const all = bestPerTeam(rows);
  const allAuto = bestPerTeam(rows, 'official_auto_score');
  let field = 'official_score';
  const pts = r => r[field];
  const unit = () => (field === 'official_auto_score' ? 'pts auto' : 'pts');
  $('#count-br').textContent = all.filter(r => r.team.country === 'BR').length;
  $('#count-all').textContent = all.length;

  const playBtn = (r) => `<button class="play" title="Assistir" aria-label="Assistir vídeo" data-video="${esc(r.youtube_id)}" data-title="#${r.team.team_number} ${esc(r.team.team_name)} · ${pts(r)} ${unit()}">${icon('play')}</button>`;
  const noPrize = t => (t.country !== 'BR' ? '<span class="badge noprize" title="Equipes de fora do Brasil não concorrem às premiações">sem premiação</span>' : '');

  function render() {
    let list, hint;
    chips.classList.toggle('hidden', tab !== 'month');
    field = tab === 'auto' ? 'official_auto_score' : 'official_score';
    if (tab === 'auto') {
      list = allAuto;
      hint = `Melhor pontuação de autônomo aprovada de cada equipe (pontos feitos só no período autônomo). A melhor equipe brasileira em 11/03/2027 ganha voucher de ${CFG.AUTO_PRIZE} na stemOS e troféu.`;
    } else if (tab === 'br') {
      list = all.filter(r => r.team.country === 'BR');
      hint = 'Melhor pontuação aprovada de cada equipe brasileira. Os 3 primeiros em 11/03/2027 recebem voucher stemOS e troféu; o 1º lugar leva também o orange banner clássico do FTC.';
    } else if (tab === 'global') {
      list = all;
      hint = 'Todas as equipes, de qualquer país. Equipes de fora do Brasil aparecem no ranking, mas não concorrem às premiações.';
    } else {
      renderChips();
      const [a, b] = monthRangeBRT(month.y, month.m);
      list = bestPerTeam(rows.filter(r => r.team?.country === 'BR' && new Date(r.created_at) >= a && new Date(r.created_at) < b));
      const closeDay = month.m === 11 ? `01/01/${month.y + 1}` : `01/${String(month.m + 2).padStart(2, '0')}/${month.y}`;
      const closed = Date.now() >= b.getTime();
      hint = `Melhor vídeo aprovado de cada equipe brasileira enviado em ${MONTHS[month.m].toLowerCase()} de ${month.y}. ` +
        (closed
          ? `Mês encerrado: fechou em ${closeDay} para avaliação. O ranking pode mudar até a organização concluir a revisão e anunciar o líder.`
          : `Valem os envios até 23:59 do último dia. O mês fecha para avaliação em ${closeDay}. Prêmio do líder: ${CFG.MONTHLY_PRIZE}.`);
    }
    $('#board-hint').textContent = hint;

    if (!list.length) {
      board.innerHTML = `<div class="empty">Nenhuma pontuação aprovada ainda.<br><br><a class="btn" href="enviar.html">${icon('upload')} Seja o primeiro a enviar</a></div>`;
      return;
    }

    const rowHtml = (r, pos) => `
        <div class="row" data-video="${esc(r.youtube_id)}" data-title="#${r.team.team_number} ${esc(r.team.team_name)} · ${pts(r)} ${unit()}">
          <div class="pos">${pos}</div>
          <div class="team-cell">
            <div class="line1"><span class="num-chip">#${r.team.team_number}</span><span class="name">${esc(r.team.team_name)}</span>${noPrize(r.team)}</div>
            <div class="loc">${teamLocation(r.team)}</div>
          </div>
          <div class="date">${fmtDay(r.played_on)}</div>
          <div class="pts">${pts(r)}<small>${unit()}</small></div>
          ${playBtn(r)}
        </div>`;

    // busca: lista simples com a posição real de cada equipe encontrada
    if (query) {
      const q = norm(query);
      const hits = list.map((r, i) => ({ r, pos: i + 1 }))
        .filter(({ r }) => String(r.team.team_number).includes(q) || norm(r.team.team_name).includes(q));
      board.innerHTML = hits.length
        ? `<p class="small muted search-count">${hits.length} ${hits.length === 1 ? 'equipe encontrada' : 'equipes encontradas'}</p>
           <div class="card list">${hits.map(({ r, pos }) => rowHtml(r, pos)).join('')}</div>`
        : `<div class="empty">Nenhuma equipe encontrada para “${esc(query)}” nesta aba.</div>`;
      return;
    }

    const top = list.slice(0, 3), rest = list.slice(3);
    const shown = expanded ? rest : rest.slice(0, PAGE - 3);
    const hidden = rest.length - shown.length;
    const places = ['1º lugar', '2º lugar', '3º lugar'];
    board.innerHTML = `
      <div class="podium">${top.map((r, i) => `
        <div class="card p${i + 1}" data-video="${esc(r.youtube_id)}" data-title="#${r.team.team_number} ${esc(r.team.team_name)} · ${pts(r)} ${unit()}">
          <div class="top"><div class="place"><span class="medal">${i + 1}</span>${places[i]}</div>${playBtn(r)}</div>
          <div class="pts">${pts(r)}<small>${unit()}</small></div>
          <div class="team-cell">
            <div class="line1"><span class="num-chip">#${r.team.team_number}</span><span class="name">${esc(r.team.team_name)}</span>${noPrize(r.team)}</div>
            <div class="loc">${teamLocation(r.team)} · ${fmtDay(r.played_on)}</div>
          </div>
        </div>`).join('')}
      </div>
      ${shown.length ? `<div class="card list">${shown.map((r, i) => rowHtml(r, i + 4)).join('')}</div>` : ''}
      ${hidden > 0 ? `<div class="more"><button class="btn" id="show-more">Mostrar mais ${hidden} ${hidden === 1 ? 'equipe' : 'equipes'}</button></div>` : ''}`;
  }

  $$('.tabs button').forEach(b => b.addEventListener('click', () => {
    $$('.tabs button').forEach(x => x.classList.toggle('active', x === b));
    tab = b.dataset.tab; expanded = false; render();
  }));
  chips.addEventListener('click', e => {
    const c = e.target.closest('[data-ym]'); if (!c) return;
    const [y, m] = c.dataset.ym.split('-').map(Number); month = { y, m }; expanded = false; render();
  });
  $('#board-search').addEventListener('input', e => { query = e.target.value.trim(); render(); });
  board.addEventListener('click', e => {
    if (e.target.closest('#show-more')) { expanded = true; render(); return; }
    const btn = e.target.closest('[data-video]');
    if (btn) openVideo(btn.dataset.video, btn.dataset.title);
  });
  render();
})();
