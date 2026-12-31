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

// Phone menu: below 768px the hamburger shows the nav links; closes on Escape, a tap outside, or choosing a link.
function setupNavMenu(nav) {
  const toggle = nav.querySelector('.nav-menu-toggle');
  if (!toggle) return;

  function isOpen() {
    return nav.classList.contains('is-menu-open');
  }

  function setOpen(open) {
    nav.classList.toggle('is-menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }

  toggle.addEventListener('click', function () {
    setOpen(!isOpen());
  });

  nav.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && isOpen()) {
      setOpen(false);
      toggle.focus();
    }
  });

  // A link may point at the current page (/#articles), so close the panel after choosing one
  nav.querySelector('.nav-links').addEventListener('click', function (event) {
    if (event.target.closest('a')) setOpen(false);
  });

  // pointerdown, because iOS Safari sends no click for taps on plain page content
  document.addEventListener('pointerdown', function (event) {
    if (!nav.contains(event.target)) setOpen(false);
  });
  nav.addEventListener('focusout', function (event) {
    if (event.relatedTarget && !nav.contains(event.relatedTarget)) setOpen(false);
  });
  window.matchMedia('(min-width: 768px)').addEventListener('change', function (event) {
    if (event.matches) setOpen(false);
  });
}

document.querySelectorAll('.nav-dropdown').forEach(setupNavDropdown);
document.querySelectorAll('.nav').forEach(setupNavMenu);
