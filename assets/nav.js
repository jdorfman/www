// Nav dropdowns (Writing, Contact): hover opens them through CSS; this adds click, touch, and keyboard support.
function setupNavDropdown(dropdown) {
  const toggle = dropdown.querySelector('.nav-dropdown-toggle');

  function setOpen(open) {
    dropdown.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }

  toggle.addEventListener('click', function () {
    setOpen(!dropdown.classList.contains('is-open'));
  });

  dropdown.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && dropdown.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });

  // Close when keyboard focus or a click moves outside the dropdown
  dropdown.addEventListener('focusout', function (event) {
    if (!dropdown.contains(event.relatedTarget)) setOpen(false);
  });
  document.addEventListener('click', function (event) {
    if (!dropdown.contains(event.target)) setOpen(false);
  });
}

document.querySelectorAll('.nav-dropdown').forEach(setupNavDropdown);
