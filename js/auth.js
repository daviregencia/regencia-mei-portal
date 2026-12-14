// Login do protótipo.
// ATENÇÃO: é só uma tela de demonstração, que roda no navegador. Não protege dados de verdade:
// na versão real, o login (gov.br ou e-mail + senha com 2 fatores) fica no backend.
// As senhas de teste estão no README (seção "Acessos de teste"); aqui só ficam os hashes.
// Cada usuário aceita mais de uma senha (lista "hashes").
const Auth = (() => {
  const CHAVE = "regencia-mei-sessao";
  const USUARIOS = [
    { login: "12345678000190", nome: "Mariana Luz", perfil: "mei", empresa: "Estúdio Luz Fotografia",
      sal: "b2be50af50198bce", hashes: ["86676049bc4da5eae0f0483c357cd923d7b1c47985be9a7c03d09f3ae79df4e7", "dd93960b525aa835c2dd416f6f454ba333da7d2ee88b2858e21051e2fbad9442"] },
    { login: "equipe@regencia.teste", nome: "Equipe Regência", perfil: "regencia", empresa: "Regência Contabilidade",
      sal: "81bcafc1d883d4fe", hashes: ["976629678ba8aed1beb8f72f1afa2d762a2154e62d4184426e988a8ec42b845b", "25a713998b799a395bedf092ebecfb9db762d23fdf8674b5caf89b6b466cb593"] },
  ];
  let sessao = null, tentativas = 0, bloqueadoAte = 0;

  const normalizar = v => { const t = v.trim().toLowerCase(); return t.includes("@") ? t : t.replace(/\D/g, ""); };
  async function sha256(texto) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
  }
  function lerSessao() {
    try { const s = JSON.parse(sessionStorage.getItem(CHAVE)); return s && s.expira > Date.now() ? s : null; } catch { return null; }
  }
  function gravarSessao(s) { try { sessionStorage.setItem(CHAVE, JSON.stringify(s)); } catch { /* segue em memória */ } }

  async function entrar(login, senha) {
    if (Date.now() < bloqueadoAte) return { ok: false, erro: `Muitas tentativas. Aguarde ${Math.ceil((bloqueadoAte - Date.now()) / 1000)} segundos.` };
    const u = USUARIOS.find(x => x.login === normalizar(login));
    const ok = u && u.hashes.includes(await sha256(`${u.sal}:${senha}`));
    if (!ok) {
      if (++tentativas >= 5) { bloqueadoAte = Date.now() + 30000; tentativas = 0; }
      return { ok: false, erro: "CNPJ, e-mail ou senha incorretos." };
    }
    tentativas = 0;
    sessao = { login: u.login, nome: u.nome, perfil: u.perfil, empresa: u.empresa, expira: Date.now() + 8 * 3600e3 };
    gravarSessao(sessao);
    return { ok: true };
  }
  function sair() { sessao = null; try { sessionStorage.removeItem(CHAVE); } catch { } location.hash = ""; location.reload(); }

  function telaLogin(aoEntrar) {
    document.body.classList.add("no-login");
    const el = document.createElement("div");
    el.className = "login";
    el.innerHTML = `
      <section class="login-marca">
        <img src="assets/logo_branco_lilas.png" alt="Regência Contabilidade">
        <h1>Portal do <b>MEI</b></h1>
        <p>DAS, notas fiscais, limite de faturamento e declaração anual num lugar só, com a Regência ao seu lado.</p>
        <ul><li>Guias do DAS sem entrar no PGMEI</li><li>Emissão de NFS-e com aviso de limite</li><li>Alertas de todos os prazos do MEI</li></ul>
      </section>
      <section class="login-form">
        <form id="formLogin" novalidate>
          <h2>Entrar</h2>
          <p class="muted">Use o CNPJ do seu MEI ou o e-mail da equipe.</p>
          <div class="campo"><label for="lgUsuario">CNPJ ou e-mail</label><input id="lgUsuario" autocomplete="username" inputmode="email" placeholder="00.000.000/0000-00" required></div>
          <div class="campo"><label for="lgSenha">Senha</label>
            <div class="senha"><input id="lgSenha" type="password" autocomplete="current-password" required><button type="button" id="lgVer" aria-label="Mostrar senha">Mostrar</button></div></div>
          <div id="lgErro" class="lg-erro" role="alert"></div>
          <button class="btn" id="lgEntrar" type="submit">Entrar</button>
          <button class="link" type="button" id="lgEsqueci">Esqueci minha senha</button>
          <p class="lg-demo">Ambiente de demonstração com uma empresa de teste. Os acessos estão no README do projeto.</p>
        </form>
      </section>`;
    document.body.appendChild(el);
    const f = el.querySelector("#formLogin"), erro = el.querySelector("#lgErro"), senha = el.querySelector("#lgSenha");
    el.querySelector("#lgVer").addEventListener("click", e => { const ver = senha.type === "password"; senha.type = ver ? "text" : "password"; e.target.textContent = ver ? "Ocultar" : "Mostrar"; });
    el.querySelector("#lgEsqueci").addEventListener("click", () => { erro.className = "lg-erro info"; erro.textContent = "Fale com a Regência pelo WhatsApp (47) 98861-3720 para redefinir a senha."; });
    f.addEventListener("submit", async e => {
      e.preventDefault();
      const u = el.querySelector("#lgUsuario").value, s = senha.value;
      if (!u || !s) { erro.className = "lg-erro"; erro.textContent = "Preencha usuário e senha."; return; }
      const b = el.querySelector("#lgEntrar"); b.disabled = true; b.textContent = "Entrando...";
      const r = await entrar(u, s);
      b.disabled = false; b.textContent = "Entrar";
      if (!r.ok) { erro.className = "lg-erro"; erro.textContent = r.erro; senha.value = ""; senha.focus(); return; }
      el.remove(); document.body.classList.remove("no-login"); aoEntrar(sessao);
    });
    el.querySelector("#lgUsuario").focus();
  }

  return {
    get sessao() { return sessao; },
    iniciar(aoEntrar) { sessao = lerSessao(); if (sessao) aoEntrar(sessao); else telaLogin(aoEntrar); },
    sair,
  };
})();
