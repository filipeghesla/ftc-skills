(async () => {
  const { session } = await initPage('enviar');
  const gate = $('#gate');
  const L = CFG.WEEKLY_LIMIT;
  $$('.limit').forEach(el => (el.textContent = L));

  if (DEMO) { gate.innerHTML = '<div class="alert info">Envios funcionam depois que o Supabase estiver configurado em <code>js/config.js</code>.</div>'; return; }
  if (isClosed()) { gate.innerHTML = '<div class="alert info">O prazo de envios terminou em 11/03/2027. Obrigado a todas as equipes! Confira o <a href="index.html">resultado final</a>.</div>'; return; }
  if (!session) { gate.innerHTML = '<div class="card"><p style="margin-top:0">Para enviar um vídeo, entre com a conta da sua equipe.</p><a class="btn" href="equipe.html?next=enviar">Entrar ou criar conta</a></div>'; return; }

  const team = await getMyTeam(session);
  if (!team) { gate.innerHTML = '<div class="card"><p style="margin-top:0">Antes de enviar, cadastre os dados da sua equipe.</p><a class="btn" href="equipe.html">Cadastrar equipe</a></div>'; return; }

  const form = $('#submit-form');
  form.classList.remove('hidden');
  $('#team-label').textContent = `#${team.team_number} ${team.team_name}`;
  $('#deadline-text').textContent = `Prazo: 11/03/2027 · faltam ${countdownText()}`;
  $('#played_on').max = todayBRT();
  $('#played_on').value = todayBRT();
  $('#team_name').value = team.team_name;
  $('#team_number').value = team.team_number;

  // preenche o responsável com o último envio DESTA equipe
  // (o filtro por team_id é obrigatório: admins conseguem ler os contatos de todas as equipes)
  const { data: last } = await sb.from('submission_private')
    .select('contact_name, contact_email, contact_phone, accepted_at, submissions!inner(team_id)')
    .eq('submissions.team_id', session.user.id)
    .order('accepted_at', { ascending: false }).limit(1).maybeSingle();
  $('#contact_name').value = last?.contact_name || '';
  $('#contact_email').value = last?.contact_email || session.user.email || '';
  $('#contact_phone').value = last?.contact_phone || '';

  async function refreshQuota() {
    const { count } = await sb.from('submissions').select('id', { count: 'exact', head: true })
      .eq('team_id', session.user.id).gte('created_at', weekStartBRT().toISOString());
    const used = count ?? 0;
    $('#quota').innerHTML = Array.from({ length: L }, (_, i) => `<span class="${i < used ? 'used' : ''}"></span>`).join('');
    $('#quota-text').textContent = used >= L
      ? `Limite desta semana atingido (${L}/${L}). Libera na segunda-feira às 00:00 (Brasília).`
      : `${used} de ${L} envios usados nesta semana (renova toda segunda, 00:00 de Brasília).`;
    $('#send').disabled = used >= L;
    return used;
  }
  await refreshQuota();

  const preview = $('#preview');
  $('#video_url').addEventListener('input', e => {
    const id = youtubeId(e.target.value);
    preview.innerHTML = id ? videoEmbed(id)
      : e.target.value.trim() ? '<div class="small" style="color:#ff8a8f">Link do YouTube não reconhecido.</div>' : '';
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('#msg');
    const url = $('#video_url').value.trim();
    const id = youtubeId(url);
    if (!id) return showAlert(msg, 'error', 'Cole um link válido do YouTube (youtube.com/watch?v=… ou youtu.be/…).');
    const num = Number($('#team_number').value);
    if (num !== team.team_number) return showAlert(msg, 'error', `O número da equipe precisa ser o mesmo do cadastro (#${team.team_number}). Se estiver errado, corrija em "Minha equipe".`);
    if ($('#contact_phone').value.replace(/\D/g, '').length < 8) return showAlert(msg, 'error', 'Informe um telefone válido, com DDD.');

    const total = Number($('#claimed_score').value), auto = Number($('#claimed_auto_score').value);
    if (auto > total) return showAlert(msg, 'error', 'A pontuação do autônomo não pode ser maior que a pontuação total.');

    $('#send').disabled = true;
    const { error } = await sb.rpc('submit_video', {
      p_video_url: url,
      p_youtube_id: id,
      p_team_name: $('#team_name').value.trim(),
      p_team_number: num,
      p_claimed_score: total,
      p_claimed_auto_score: auto,
      p_played_on: $('#played_on').value,
      p_contact_name: $('#contact_name').value.trim(),
      p_contact_email: $('#contact_email').value.trim(),
      p_contact_phone: $('#contact_phone').value.trim(),
      p_notes: $('#notes').value.trim(),
      p_score_true: $('#d_score').checked,
      p_no_edits: $('#d_edits').checked,
      p_robot_number: $('#d_robot').checked,
      p_core_values: $('#d_core').checked,
      p_video_use: $('#d_video').checked,
    });
    if (error) {
      showAlert(msg, 'error', friendlyError(error));
      await refreshQuota();
      return;
    }
    for (const k of ['video_url', 'claimed_score', 'claimed_auto_score', 'notes']) $('#' + k).value = '';
    $$('#submit-form input[type=checkbox]').forEach(c => (c.checked = false));
    preview.innerHTML = '';
    $('#played_on').value = todayBRT();
    showAlert(msg, 'success', 'Vídeo enviado! A organização vai revisar e você acompanha o status em "Minha equipe".');
    await refreshQuota();
  });
})();
