// ===============================
// frontend/js/auth-page.js
// Lógica da tela de login/signup (login.html)
//
// Reescrito em POO: AuthPageController encapsula os elementos do DOM e
// os handlers de login/signup/alternância de formulário.
// ===============================

class AuthPageController {
  constructor() {
    this.loginForm = document.getElementById("login-form");
    this.signupForm = document.getElementById("signup-form");
    this.showSignup = document.getElementById("show-signup");
    this.showLogin = document.getElementById("show-login");
    this.loginBox = document.getElementById("login-box");
    this.signupBox = document.getElementById("signup-box");
    this.oauthConsentModal = document.getElementById("oauth-consent-modal");
    this.oauthConsentContinueBtn = document.getElementById("oauth-consent-continue");
    this.oauthConsentCancelBtn = document.getElementById("oauth-consent-cancel");
    this.oauthConsentError = document.getElementById("oauth-consent-error");
    this.pendingLogin = null;
    this.pendingPasswordChange = null;
  }

  init() {
    if (Auth.isLoggedIn()) {
      window.location.href = "dashboard.html";
      return;
    }

    this._addPasswordHelpControls();
    this.showSignup.addEventListener("click", (e) => this._handleShowSignup(e));
    this.showLogin.addEventListener("click", (e) => this._handleShowLogin(e));
    this.loginForm.addEventListener("submit", (e) => this._handleLoginSubmit(e));
    this.signupForm.addEventListener("submit", (e) => this._handleSignupSubmit(e));
    document.getElementById("show-password-change").addEventListener("click", () => this._showPasswordChange());
    document.getElementById("cancel-password-change").addEventListener("click", () => this._hidePasswordChange());
    document.getElementById("password-change-form").addEventListener("submit", (e) => this._handlePasswordChangeSubmit(e));
    document.getElementById("show-password-help").addEventListener("click", () => {
      document.getElementById("password-help").classList.toggle("hidden");
    });
    if (this.oauthConsentContinueBtn) {
      this.oauthConsentContinueBtn.addEventListener("click", () => this._confirmOAuthConsent());
    }
    if (this.oauthConsentCancelBtn) {
      this.oauthConsentCancelBtn.addEventListener("click", () => this._closeOAuthConsentModal());
    }
  }

  _addPasswordHelpControls() {
    this.loginForm.insertAdjacentHTML("afterend", `
      <div class="button-row mt-10">
        <button type="button" id="show-password-change" class="secondary flex-1">Alterar senha</button>
        <button type="button" id="show-password-help" class="secondary flex-1">Relembrar senha</button>
      </div>
      <div id="password-help" class="small-muted hidden mt-10" role="status">
        Por segurança, não é possível recuperar a senha atual. Entre em contato com o suporte para receber ajuda:
        <a href="mailto:felipersantos1988@gmail.com?subject=Ajuda%20com%20minha%20senha">Enviar e-mail ao suporte</a>.
      </div>
      <section id="password-change-box" class="hidden mt-16" aria-labelledby="password-change-title">
        <h2 id="password-change-title" class="fs-18">Alterar senha</h2>
        <p class="small-muted">Confirme sua senha atual e escolha uma nova senha com pelo menos 6 caracteres.</p>
        <div id="password-change-error" class="error-box hidden" role="alert"></div>
        <div id="password-change-success" class="success-box hidden" role="status"></div>
        <form id="password-change-form">
          <div class="field field-icon">
            <label for="password-change-email">E-mail</label>
            <input type="email" id="password-change-email" required autocomplete="email" placeholder="voce@email.com" />
          </div>
          <div class="field field-icon">
            <label for="password-change-current">Senha atual</label>
            <input type="password" id="password-change-current" required autocomplete="current-password" />
          </div>
          <div class="field field-icon">
            <label for="password-change-new">Nova senha</label>
            <input type="password" id="password-change-new" required minlength="6" autocomplete="new-password" />
          </div>
          <div class="field field-icon">
            <label for="password-change-confirm">Confirme a nova senha</label>
            <input type="password" id="password-change-confirm" required minlength="6" autocomplete="new-password" />
          </div>
          <button type="submit" class="primary w3-round-large"><i class="fa fa-key"></i> Salvar nova senha</button>
          <button type="button" id="cancel-password-change" class="secondary w3-round-large">Cancelar</button>
        </form>
      </section>
    `);
  }

  _handleShowSignup(e) {
    e.preventDefault();
    this._hidePasswordChange();
    this.loginBox.classList.add("hidden");
    this.signupBox.classList.remove("hidden");
  }

  _handleShowLogin(e) {
    e.preventDefault();
    this.signupBox.classList.add("hidden");
    this.loginBox.classList.remove("hidden");
    this._hidePasswordChange();
  }

  _showPasswordChange() {
    this.loginForm.classList.add("hidden");
    document.querySelector("#login-box > .button-row").classList.add("hidden");
    document.getElementById("password-help").classList.add("hidden");
    document.getElementById("password-change-box").classList.remove("hidden");
    const loginEmail = document.getElementById("login-email").value.trim();
    if (loginEmail) document.getElementById("password-change-email").value = loginEmail;
    document.getElementById("password-change-email").focus();
  }

  _hidePasswordChange() {
    const panel = document.getElementById("password-change-box");
    if (!panel) return;
    panel.classList.add("hidden");
    this.loginForm.classList.remove("hidden");
    const controls = document.querySelector("#login-form + .button-row");
    if (controls) controls.classList.remove("hidden");
    const form = document.getElementById("password-change-form");
    if (form) form.reset();
    ["password-change-error", "password-change-success"].forEach((id) => {
      const message = document.getElementById(id);
      if (message) {
        message.classList.add("hidden");
        message.textContent = "";
      }
    });
  }

  _handlePasswordChangeSubmit(e) {
    e.preventDefault();
    const errorBox = document.getElementById("password-change-error");
    const successBox = document.getElementById("password-change-success");
    errorBox.classList.add("hidden");
    successBox.classList.add("hidden");

    const newPassword = document.getElementById("password-change-new").value;
    const confirmation = document.getElementById("password-change-confirm").value;
    if (newPassword !== confirmation) {
      errorBox.textContent = "A confirmação não corresponde à nova senha.";
      errorBox.classList.remove("hidden");
      return;
    }

    this.pendingLogin = {
      email: document.getElementById("password-change-email").value.trim(),
      password: document.getElementById("password-change-current").value,
    };
    this.pendingPasswordChange = { newPassword };
    this._openOAuthConsentModal();
  }

  async _handleLoginSubmit(e) {
    e.preventDefault();
    const errorBox = document.getElementById("login-error");
    errorBox.classList.add("hidden");

    this.pendingLogin = {
      email: document.getElementById("login-email").value.trim(),
      password: document.getElementById("login-password").value,
    };
    this.pendingPasswordChange = null;
    this._openOAuthConsentModal();
  }

  _openOAuthConsentModal() {
    if (!this.oauthConsentModal) return;
    if (this.oauthConsentError) this.oauthConsentError.classList.add("hidden");
    this.oauthConsentModal.classList.remove("hidden");
  }

  _closeOAuthConsentModal() {
    if (!this.oauthConsentModal) return;
    this.oauthConsentModal.classList.add("hidden");
    if (this.oauthConsentError) this.oauthConsentError.classList.add("hidden");
  }

  async _confirmOAuthConsent() {
    if (!this.pendingLogin) return;
    const errorBox = this.pendingPasswordChange
      ? document.getElementById("password-change-error")
      : document.getElementById("login-error");
    errorBox.classList.add("hidden");
    if (this.oauthConsentError) this.oauthConsentError.classList.add("hidden");
    if (this.oauthConsentContinueBtn) this.oauthConsentContinueBtn.disabled = true;

    try {
      const { token } = await Api.login({
        email: this.pendingLogin.email,
        password: this.pendingLogin.password,
        oauth_consent: true,
      });
      Auth.setToken(token);

      if (this.pendingPasswordChange) {
        await Api.changePassword({
          currentPassword: this.pendingLogin.password,
          newPassword: this.pendingPasswordChange.newPassword,
        });
        Auth.clearToken();
        this.pendingLogin = null;
        this.pendingPasswordChange = null;
        this._closeOAuthConsentModal();
        this._hidePasswordChange();
        const successBox = document.getElementById("login-error");
        successBox.textContent = "Senha alterada com sucesso. Você já pode entrar com a nova senha.";
        successBox.classList.remove("hidden");
        return;
      }

      this.pendingLogin = null;
      this._closeOAuthConsentModal();
      window.location.href = "dashboard.html";
    } catch (err) {
      if (this.oauthConsentError) {
        this.oauthConsentError.textContent = err.message;
        this.oauthConsentError.classList.remove("hidden");
      } else {
        errorBox.textContent = err.message;
        errorBox.classList.remove("hidden");
      }
      if (this.pendingPasswordChange && Auth.isLoggedIn()) Auth.clearToken();
    } finally {
      if (this.oauthConsentContinueBtn) this.oauthConsentContinueBtn.disabled = false;
    }
  }

  async _handleSignupSubmit(e) {
    e.preventDefault();
    const errorBox = document.getElementById("signup-error");
    errorBox.classList.add("hidden");

    const company_name = document.getElementById("signup-company").value.trim();
    const admin_name = document.getElementById("signup-name").value.trim();
    const email = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;

    try {
      const { token } = await Api.signup({ company_name, admin_name, email, password });
      Auth.setToken(token);
      window.location.href = "dashboard.html";
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.classList.remove("hidden");
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  new AuthPageController().init();
});
