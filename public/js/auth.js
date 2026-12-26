(() => {
  const { apiFetch, setAuth, isAuthenticated, showToast, setupAccessibleValidation } = window.Vero;

  const tabs = document.querySelectorAll('.auth-tab');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const alertEl = document.getElementById('auth-alert');
  const headingEl = document.getElementById('auth-heading');
  const subheadingEl = document.getElementById('auth-subheading');

  const ALLOWED_NEXT = new Set(['index.html', 'cart.html', 'checkout.html', 'orders.html']);

  function getSafeNextUrl() {
    const raw = new URLSearchParams(window.location.search).get('next') || '';
    return ALLOWED_NEXT.has(raw) ? raw : 'index.html';
  }

  function showAlert(message, type = 'error') {
    alertEl.className = `alert alert-${type}`;
    alertEl.textContent = message;
    alertEl.style.display = 'flex';
  }

  function clearAlert() {
    alertEl.style.display = 'none';
    alertEl.textContent = '';
  }

  function switchTab(mode) {
    clearAlert();
    const isRegister = mode === 'register';

    tabs.forEach((tab) => {
      const active = tab.dataset.tab === mode;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });

    loginForm.style.display = isRegister ? 'none' : 'grid';
    registerForm.style.display = isRegister ? 'grid' : 'none';

    headingEl.textContent = isRegister ? 'Create your account' : 'Welcome back';
    subheadingEl.textContent = isRegister
      ? 'Join Vero Goods for faster checkout and full order history.'
      : 'Sign in to check out faster and view your order history.';
    document.title = `${isRegister ? 'Create Account' : 'Sign In'} — Vero Goods`;
  }

  function init() {
    const params = new URLSearchParams(window.location.search);
    if (isAuthenticated()) {
      window.location.href = getSafeNextUrl();
      return;
    }

    setupAccessibleValidation(loginForm);
    setupAccessibleValidation(registerForm);

    if (params.get('tab') === 'register') {
      switchTab('register');
    }

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    });

    loginForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearAlert();
      loginForm.classList.add('was-validated');

      if (!loginForm.checkValidity()) {
        loginForm.querySelector(':invalid')?.focus();
        return;
      }

      const submitBtn = document.getElementById('login-submit');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing in...';

      const formData = new FormData(loginForm);
      try {
        const data = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: String(formData.get('email') || '').trim(),
            password: String(formData.get('password') || ''),
          }),
        });
        setAuth(data.token, data.user);
        showToast(`Welcome back, ${data.user.name.split(' ')[0]}!`, 'success');
        window.location.href = getSafeNextUrl();
      } catch (err) {
        showAlert(err.message || 'Unable to sign in. Please check your credentials.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign In';
      }
    });

    registerForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearAlert();
      registerForm.classList.add('was-validated');

      if (!registerForm.checkValidity()) {
        registerForm.querySelector(':invalid')?.focus();
        return;
      }

      const submitBtn = document.getElementById('register-submit');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account...';

      const formData = new FormData(registerForm);
      try {
        const data = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: String(formData.get('name') || '').trim(),
            email: String(formData.get('email') || '').trim(),
            password: String(formData.get('password') || ''),
          }),
        });
        setAuth(data.token, data.user);
        showToast(`Account created! Welcome, ${data.user.name.split(' ')[0]}.`, 'success');
        window.location.href = getSafeNextUrl();
      } catch (err) {
        showAlert(err.message || 'Could not create your account. Please try again.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Account';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
