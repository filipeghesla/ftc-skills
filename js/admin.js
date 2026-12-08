(async () => {
  const { session, admin } = await initPage('admin');
  const list = $('#list');
  if (DEMO) { list.innerHTML = '<div class="alert info">O painel admin funciona depois que o Supabase estiver configurado.</div>'; return; }
  if (!session) { list.innerHTML = '<div class="alert info">Entre com sua conta em <a href="equipe.html">Entrar</a>.</div>'; return; }
  if (!admin) { list.innerHTML = '<div class="alert error">Sua conta não é admin. Peça para adicionarem seu usuário na tabela <code>admins</code> (veja o README).</div>'; return; }

  let status = 'pending';
  const label = { pending: 'Em análise', approved: 'Aprovado', rejected: 'Reprovado' };

  async function updateCount() {
    const { count } = await sb.from('submissions').select('id', { count: 'exact', head: true }).eq('status', 'pending');
    $('#count-pending').textContent = count ? `(${count})` : '';
  }

  async function load() {
    list.innerHTML = '<p class="muted">Carregando…</p>';
    const { data, error } = await sb.from('submissions')
      .select('*, team:teams(team_number, team_name, country, state, city, instagram), priv:submission_private(*)')
      .eq('status', status)
      .order('created_at', { ascending: status === 'pending' })
      .limit(100);
    if (error) { list.innerHTML = `<div class="alert error">${esc(error.message)}</div>`; return; }
    if (!data.length) { list.innerHTML = `<div class="empty">Nada aqui. ${status === 'pending' ? 'Fila zerada 🎉' : ''}</div>`; return; }

    list.innerHTML = data.map(s => {
      const t = s.team || {};
      const pv = (Array.isArray(s.priv) ? s.priv[0] : s.priv) || {};
      const numMismatch = t.team_number !== s.team_number;
      return `<div class="card" data-id="${s.id}">
        <div class="review">
          <div>${videoEmbed(s.youtube_id)}
            <p class="small" style="margin:8px 0 0"><a href="${esc(s.video_url)}" target="_blank" rel="noopener noreferrer">Abrir no YouTube ↗</a></p></div>
          <div>
            <span class="badge ${s.status}">${label[s.status]}</span>
            <h3 style="margin-top:8px"><span style="color:var(--blue)">#${t.team_number}</span> ${esc(t.team_name)}</h3>
            <div class="small muted">${teamLocation(t)}${t.country !== 'BR' ? ' · <span class="badge noprize">sem premiação</span>' : ''}</div>
            <dl class="kv">
              <dt>Nº informado</dt><dd><b>#${s.team_number}</b> · ${esc(s.team_name)}${numMismatch ? ' <span class="badge rejected">diferente do cadastro</span>' : ''}</dd>
              <dt>Pontos informados</dt><dd><b>${s.claimed_score}</b> total · <b>${s.claimed_auto_score}</b> no autônomo</dd>
              <dt>Data da partida</dt><dd>${fmtDay(s.played_on)}</dd>
              <dt>Enviado em</dt><dd>${fmtDateTime(s.created_at)}</dd>
              <dt>Responsável</dt><dd>${esc(pv.contact_name || '—')}</dd>
              <dt>E-mail</dt><dd>${pv.contact_email ? `<a href="mailto:${esc(pv.contact_email)}">${esc(pv.contact_email)}</a>` : '—'}</dd>
              <dt>Telefone</dt><dd>${pv.contact_phone ? `<a href="https://wa.me/${esc(pv.contact_phone.replace(/\D/g, '').replace(/^(?!55)(\d{10,11})$/, '55$1'))}" target="_blank" rel="noopener">${esc(pv.contact_phone)}</a>` : '—'}</dd>
              <dt>Declarações</dt><dd>${pv.authorized_video_use ? '✓ todas aceitas, incluindo uso do vídeo' : '<span class="badge rejected">não registradas</span>'}</dd>
              ${t.instagram ? `<dt>Instagram</dt><dd>${esc(t.instagram)}</dd>` : ''}
              ${s.notes ? `<dt>Obs. da equipe</dt><dd>${esc(s.notes)}</dd>` : ''}
              ${s.reviewed_at ? `<dt>Revisado em</dt><dd>${fmtDateTime(s.reviewed_at)}</dd>` : ''}
            </dl>
            <div class="alert info" style="margin:0 0 14px">Antes de aprovar, confira: número <b>#${s.team_number}</b> visível no robô, vídeo sem cortes, câmera única com a arena inteira, placar e cronômetro na tela.</div>
            <div class="grid-2">
              <div class="field"><label>Pontuação oficial (total)</label><input type="number" class="score-in" min="0" max="9999" value="${s.official_score ?? s.claimed_score}"></div>
              <div class="field"><label>Pontuação oficial (autônomo)</label><input type="number" class="auto-in" min="0" max="9999" value="${s.official_auto_score ?? s.claimed_auto_score}"></div>
            </div>
            <div class="field"><label>Comentário para a equipe <span class="muted">(obrigatório ao reprovar)</span></label><textarea class="note-in" maxlength="1000">${esc(s.review_note || '')}</textarea></div>
            <div class="btn-row">
              ${s.status !== 'approved' ? '<button class="btn ok" data-act="approved">✓ Aprovar</button>' : '<button class="btn secondary" data-act="approved">Salvar pontuação</button>'}
              ${s.status !== 'rejected' ? '<button class="btn bad" data-act="rejected">✕ Reprovar</button>' : ''}
              ${s.status !== 'pending' ? '<button class="btn secondary small" data-act="pending">Voltar p/ pendente</button>' : ''}
            </div>
            <div class="msg hidden"></div>
          </div>
        </div>
      </div>`;
    }).join('');
  }

  list.addEventListener('click', async e => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const card = btn.closest('[data-id]');
    const act = btn.dataset.act;
    const score = Number($('.score-in', card).value);
    const auto = Number($('.auto-in', card).value);
    const note = $('.note-in', card).value.trim();
    const msg = $('.msg', card);
    if (act === 'rejected' && !note) return showAlert(msg, 'error', 'Escreva o motivo da reprovação para a equipe.');
    if (act === 'approved' && !(Number.isInteger(score) && score >= 0)) return showAlert(msg, 'error', 'Pontuação inválida.');
    if (act === 'approved' && !(Number.isInteger(auto) && auto >= 0 && auto <= score)) return showAlert(msg, 'error', 'Pontuação do autônomo inválida (precisa ser entre 0 e o total).');

    const patch = { status: act, review_note: note || null, official_score: act === 'approved' ? score : null, official_auto_score: act === 'approved' ? auto : null };
    $$('button', card).forEach(b => (b.disabled = true));
    const { error } = await sb.from('submissions').update(patch).eq('id', card.dataset.id);
    if (error) { $$('button', card).forEach(b => (b.disabled = false)); return showAlert(msg, 'error', error.message); }
    card.style.transition = 'opacity .3s'; card.style.opacity = '0';
    setTimeout(() => { card.remove(); if (!$('[data-id]', list)) load(); }, 300);
    updateCount();
  });

  $$('.tabs button').forEach(b => b.addEventListener('click', () => {
    $$('.tabs button').forEach(x => x.classList.toggle('active', x === b));
    status = b.dataset.status; load();
  }));

  updateCount();
  load();
})();
