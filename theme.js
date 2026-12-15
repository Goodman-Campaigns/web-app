/* Light / dark mode for the builder and the settings page. Follows the computer's setting until someone picks one;
 * the choice is kept in this browser. Loaded in <head> so the page never flashes the wrong colors. */
(function () {
  var KEY = 'eb_theme', root = document.documentElement, mq = window.matchMedia('(prefers-color-scheme: dark)');
  function chosen() { try { var t = localStorage.getItem(KEY); return t === 'light' || t === 'dark' ? t : null; } catch (e) { return null; } }
  function apply() {
    root.setAttribute('data-theme', chosen() || (mq.matches ? 'dark' : 'light'));
    var now = root.getAttribute('data-theme');
    Array.prototype.forEach.call(document.querySelectorAll('[data-themeset]'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-themeset') === now);
      b.setAttribute('aria-pressed', b.getAttribute('data-themeset') === now ? 'true' : 'false');
    });
  }
  apply();
  if (mq.addEventListener) mq.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', function () {
    Array.prototype.forEach.call(document.querySelectorAll('[data-themeset]'), function (b) {
      b.addEventListener('click', function () {
        try { localStorage.setItem(KEY, b.getAttribute('data-themeset')); } catch (e) { /* ignore */ }
        apply();
      });
    });
    apply();
  });
})();
