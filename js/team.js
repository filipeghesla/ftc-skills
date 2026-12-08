(async () => {
  if (DEMO) { await initPage('equipe'); $('#demo-view').classList.remove('hidden'); return; }

  // link de recuperação de senha chega com #type=recovery
  const isRecovery = location.hash.includes('type=recovery');
  const { session } = await initPage('equipe');

  if (isRecovery && session) return showReset();
  if (!session) return showAuth();
  return showTeam(session);

  // ---------- login / cadastro ----------
  function showAuth() {
    $('#auth-view').classList.remove('hidden');
    let mode = 'login';
    const msg = $('#auth-msg');
    $$('#auth-view .tabs button').forEach(b => b.addEventListener('click', () => {
      mode = b.dataset.mode;
      $$('#auth-view .tabs button').forEach(x => x.classList.toggle('active', x === b));
      $('#auth-submit').textContent = mode === 'login' ? 'Entrar' : 'Criar conta';
      $('#password').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
      $('#forgot').classList.toggle('hidden', mode !== 'login');
      $('#password2-field').classList.toggle('hidden', mode === 'login');
      $('#password2').required = mode !== 'login';
      msg.classList.add('hidden');
    }));

    $('#auth-form').addEventListener('submit', async e => {
      e.preventDefault();
      const email = $('#email').value.trim(), password = $('#password').value;
      const btn = $('#auth-submit'); btn.disabled = true;
      try {
        if (mode === 'login') {
          const { error } = await sb.auth.signInWithPassword({ email, password });
          if (error) throw error;
          const next = new URLSearchParams(location.search).get('next');
          location.href = next === 'enviar' ? 'enviar.html' : 'equipe.html';
        } else {
          if (password !== $('#password2').value) throw new Error('As duas senhas não são iguais. Digite a mesma senha nos dois campos.');
          const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: new URL('equipe.html', location.href).href } });
          if (error) throw error;
          if (data.session) location.reload();
          else showAlert(msg, 'success', 'Conta criada! Enviamos um e-mail de confirmação. Clique no link e depois entre aqui.');
        }
      } catch (err) { showAlert(msg, 'error', friendlyError(err)); }
      btn.disabled = false;
    });

    $('#forgot').addEventListener('click', async () => {
      const email = $('#email').value.trim();
      if (!email) return showAlert(msg, 'error', 'Digite seu e-mail acima e clique de novo em "Esqueci a senha".');
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: new URL('equipe.html', location.href).href });
      showAlert(msg, error ? 'error' : 'success', error ? friendlyError(error) : 'Se esse e-mail tiver conta, você vai receber um link para criar uma nova senha.');
    });
  }

  function showReset() {
    $('#reset-view').classList.remove('hidden');
    $('#reset-form').addEventListener('submit', async e => {
      e.preventDefault();
      if ($('#new-password').value !== $('#new-password2').value) return showAlert($('#reset-msg'), 'error', 'As duas senhas não são iguais. Digite a mesma senha nos dois campos.');
      const { error } = await sb.auth.updateUser({ password: $('#new-password').value });
      if (error) return showAlert($('#reset-msg'), 'error', friendlyError(error));
      history.replaceState(null, '', 'equipe.html');
      showAlert($('#reset-msg'), 'success', 'Senha atualizada!');
      setTimeout(() => location.reload(), 1200);
    });
  }

  // ---------- perfil ----------
  async function showTeam(session) {
    $('#team-view').classList.remove('hidden');
    $('#logout').addEventListener('click', async () => { await sb.auth.signOut(); location.href = 'index.html'; });

    const team = await getMyTeam(session);
    $('#country').innerHTML = countryOptions(team?.country || 'BR');
    $('#state-br').innerHTML = '<option value="">Selecione</option>' + BR_STATES.map(s => `<option ${team?.state === s ? 'selected' : ''}>${s}</option>`).join('');
    const syncCountry = () => {
      const br = $('#country').value === 'BR';
      $('#state-br').classList.toggle('hidden', !br);
      $('#state-other').classList.toggle('hidden', br);
      $('#country-note').classList.toggle('hidden', br);
    };
    $('#country').addEventListener('change', syncCountry);

    if (team) {
      $('#team-title').textContent = `#${team.team_number} ${team.team_name}`;
      $('#team-intro').textContent = 'Dados públicos da equipe no leaderboard.';
      for (const k of ['team_number', 'team_name', 'city', 'instagram']) $('#' + k).value = team[k] ?? '';
      if (team.country !== 'BR') $('#state-other').value = team.state ?? '';
    }
    syncCountry();

    $('#team-form').addEventListener('submit', async e => {
      e.preventDefault();
      const country = $('#country').value;
      const row = {
        id: session.user.id,
        team_number: Number($('#team_number').value),
        team_name: $('#team_name').value.trim(),
        country,
        state: (country === 'BR' ? $('#state-br').value : $('#state-other').value.trim()) || null,
        city: $('#city').value.trim() || null,
        instagram: $('#instagram').value.trim() || null,
      };
      const { error } = team
        ? await sb.from('teams').update(row).eq('id', session.user.id)
        : await sb.from('teams').insert(row);
      if (error) return showAlert($('#team-msg'), 'error', friendlyError(error));
      showAlert($('#team-msg'), 'success', 'Equipe salva!');
      if (!team) setTimeout(() => location.reload(), 800);
    });

    if (!team) { $('#my-subs').innerHTML = '<p class="muted">Cadastre a equipe acima para poder enviar vídeos.</p>'; return; }

    const { data: subs, error } = await sb.from('submissions').select('*').eq('team_id', session.user.id).order('created_at', { ascending: false });
    if (error) { $('#my-subs').innerHTML = `<div class="alert error">${esc(error.message)}</div>`; return; }
    if (!subs.length) { $('#my-subs').innerHTML = '<p class="muted">Nenhum envio ainda.</p>'; return; }
    const label = { pending: 'Em análise', approved: 'Aprovado', rejected: 'Reprovado' };
    $('#my-subs').innerHTML = subs.map(s => `
      <div class="sub-item">
        <div>
          <span class="badge ${s.status}">${label[s.status]}</span>
          <strong style="margin-left:6px">${s.status === 'approved' ? s.official_score : s.claimed_score} pts</strong>
          <span class="muted small">· autônomo ${s.status === 'approved' ? s.official_auto_score : s.claimed_auto_score}</span>
          ${s.status === 'approved' && (s.official_score !== s.claimed_score || s.official_auto_score !== s.claimed_auto_score) ? `<span class="muted small">(informado: ${s.claimed_score} / ${s.claimed_auto_score})</span>` : ''}
          <div class="small muted">Partida de ${fmtDay(s.played_on)} · enviado em ${fmtDateTime(s.created_at)}</div>
          ${s.review_note ? `<div class="small" style="margin-top:4px">💬 ${esc(s.review_note)}</div>` : ''}
        </div>
        <div><button class="btn secondary small" data-video="${esc(s.youtube_id)}">Ver vídeo</button></div>
      </div>`).join('');
    $('#my-subs').addEventListener('click', e => {
      const b = e.target.closest('[data-video]'); if (b) openVideo(b.dataset.video, 'Meu envio');
    });
  }
})();
