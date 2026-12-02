function showToast(message, ok) {
  let box = document.getElementById('toast-box');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toast-box';
    box.className = 'toast-container position-fixed bottom-0 end-0 p-3';
    box.style.zIndex = 1100;
    document.body.appendChild(box);
  }

  const el = document.createElement('div');
  el.className = 'toast align-items-center text-white border-0 bg-brand';
  el.setAttribute('role', 'alert');
  el.innerHTML =
    '<div class="d-flex">' +
      '<div class="toast-body"></div>' +
      '<button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>' +
    '</div>';
  el.querySelector('.toast-body').textContent = message;
  box.appendChild(el);

  el.addEventListener('hidden.bs.toast', () => el.remove());
  new bootstrap.Toast(el, { delay: 3000 }).show();
}

async function post(url, body) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (r.status === 401) {
    location.href = '/login';
    return null;
  }
  return r.json();
}

document.addEventListener('click', async e => {
  const btn = e.target.closest('[data-cart]');
  if (!btn) return;

  const action = btn.dataset.cart;
  const id = btn.dataset.id;
  let res;

  if (action === 'add') {
    res = await post('/cart/add', { product_id: id });
    if (res) showToast(res.message, res.ok);
  } else if (action === 'change') {
    res = await post('/cart/change', { product_id: id, delta: Number(btn.dataset.delta) });
    if (res && res.ok) location.reload();
    else if (res) showToast(res.message, false);
  } else if (action === 'remove') {
    res = await post('/cart/remove', { product_id: id });
    if (res && res.ok) location.reload();
  }
});