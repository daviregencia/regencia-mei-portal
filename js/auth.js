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

  const normalizar = v => { const t = v.replace(/[\s\u00a0\u200b]/g, "").toLowerCase(); return t.includes("@") ? t : t.replace(/\D/g, ""); };
  // Usa a criptografia do navegador; onde ela não existe (endereço http:// sem cadeado, navegador antigo),
  // calcula o SHA-256 em JavaScript puro, com o mesmo resultado.
  async function sha256(texto) {
    const bytes = new TextEncoder().encode(texto);
    if (window.crypto && crypto.subtle && window.isSecureContext !== false) {
      try {
        const buf = await crypto.subtle.digest("SHA-256", bytes);
        return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, "0")).join("");
      } catch (e) { /* cai no cálculo em JavaScript */ }
    }
    return sha256js(bytes);
  }
  function sha256js(bytes) {
    const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const len = bytes.length, total = ((len + 9 + 63) >> 6) << 6, m = new Uint8Array(total);
    m.set(bytes); m[len] = 0x80;
    const bits = len * 8, dv = new DataView(m.buffer);
    dv.setUint32(total - 8, Math.floor(bits / 0x100000000)); dv.setUint32(total - 4, bits >>> 0);
    const w = new Uint32Array(64), r = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < total; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
        const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      [a, b, c, d, e, f, g, h].forEach((v, i) => H[i] = (H[i] + v) >>> 0);
    }
    return H.map(v => v.toString(16).padStart(8, "0")).join("");
  }
  // Senha colada de PDF, e-mail ou WhatsApp pode vir com espaços ou com outro tipo de traço.
  const limparSenha = s => String(s).replace(/[\u2010-\u2015\u2212]/g, "-").replace(/[\s\u00a0\u200b]/g, "");
  function lerSessao() {
    try { const s = JSON.parse(sessionStorage.getItem(CHAVE)); return s && s.expira > Date.now() ? s : null; } catch { return null; }
  }
  function gravarSessao(s) { try { sessionStorage.setItem(CHAVE, JSON.stringify(s)); } catch { /* segue em memória */ } }

  async function entrar(login, senha) {
    if (Date.now() < bloqueadoAte) return { ok: false, erro: `Muitas tentativas. Aguarde ${Math.ceil((bloqueadoAte - Date.now()) / 1000)} segundos.` };
    const u = USUARIOS.find(x => x.login === normalizar(login));
    const ok = u && u.hashes.includes(await sha256(`${u.sal}:${limparSenha(senha)}`));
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
          <div class="campo"><label for="lgUsuario">CNPJ ou e-mail</label><input id="lgUsuario" autocomplete="username" inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="00.000.000/0000-00" required></div>
          <div class="campo"><label for="lgSenha">Senha</label>
            <div class="senha"><input id="lgSenha" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required><button type="button" id="lgVer" aria-label="Mostrar senha">Mostrar</button></div></div>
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
      let r;
      try { r = await entrar(u, s); }
      catch (falha) { r = { ok: false, erro: "Não foi possível entrar neste navegador (" + (falha && falha.message || falha) + "). Tente o Chrome, o Edge ou o Safari atualizados." }; }
      b.disabled = false; b.textContent = "Entrar";
      if (!r.ok) { erro.className = "lg-erro"; erro.textContent = r.erro; senha.value = ""; senha.focus(); return; }
      el.remove(); document.body.classList.remove("no-login");
      try { aoEntrar(sessao); }
      catch (falha) { document.body.insertAdjacentHTML("afterbegin", '<div class="erro-geral">O portal não conseguiu abrir neste navegador. Atualize o navegador ou use o Chrome, o Edge ou o Safari. Detalhe: ' + String(falha && falha.message || falha).replace(/[<>&]/g, "") + "</div>"); }
    });
    el.querySelector("#lgUsuario").focus();
  }

  return {
    get sessao() { return sessao; },
    iniciar(aoEntrar) { sessao = lerSessao(); if (sessao) aoEntrar(sessao); else telaLogin(aoEntrar); },
    sair,
  };
})();
