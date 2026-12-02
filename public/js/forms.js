document.querySelectorAll('form[data-ajax]').forEach(form => {
  form.addEventListener('submit', async e => {
    e.preventDefault();

    form.querySelectorAll('.is-invalid').forEach(el => el.classList.remove('is-invalid'));
    form.querySelectorAll('[data-error]').forEach(el => el.textContent = '');

    const data = Object.fromEntries(new FormData(form).entries());

    const res = await fetch(form.getAttribute('action'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const json = await res.json();

    if (json.ok) {
      location.href = json.redirect || '/';
      return;
    }

    for (const [field, msg] of Object.entries(json.errors || {})) {
      const box = form.querySelector('[data-error="' + field + '"]');
      if (box) box.textContent = msg;
      const input = form.querySelector('[name="' + field + '"]');
      if (input) input.classList.add('is-invalid');
    }
  });
});