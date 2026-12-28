// Draw from this page, independent of the viewport and cached social previews.
(function setupDownload() {
  const button = document.querySelector('.drive-download');
  if (!button) return;
  button.hidden = false;
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 900;
      const ctx = canvas.getContext('2d');
      const red = getComputedStyle(document.querySelector('.bank-title')).color;
      const white = '#f0f0f0';
      const muted = '#aaa';
      const head = '500 1px "OpenMono Cond"';
      const body = '1px "OpenMono Kinky"';
      const logo = '112px Anton';

      // Standalone SVG images need their own masks, gradients and stroke styles.
      const bag = document.querySelector('.drive-bag').cloneNode(true);
      bag.prepend(document.querySelector('.drive-defs defs').cloneNode(true));
      bag.setAttribute('width', 264);
      bag.setAttribute('height', 450);
      for (const part of bag.querySelectorAll('[class]')) {
        const style = getComputedStyle(document.querySelector(`.drive-bag .${part.getAttribute('class')}`));
        for (const name of ['fill', 'stroke', 'stroke-width']) part.setAttribute(name, style.getPropertyValue(name));
      }
      const image = new Image();
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(bag))}`;
      await Promise.all([image.decode(), ...[logo, head, body].map(font => document.fonts.load(font))]);

      ctx.fillStyle = '#151518';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Center the drop and wordmark together using the actual ink bounds.
      ctx.font = logo;
      ctx.fillStyle = red;
      const words = 'BLOOD BANK';
      const metrics = ctx.measureText(words);
      const cap = metrics.actualBoundingBoxAscent;
      const gapAndDrop = cap * 0.9;
      const left = (canvas.width - gapAndDrop - metrics.actualBoundingBoxLeft - metrics.actualBoundingBoxRight) / 2;
      ctx.fillText(words, left + gapAndDrop + metrics.actualBoundingBoxLeft, 48 + cap);
      ctx.save();
      ctx.translate(left, 48);
      ctx.scale(cap / 450.54, cap / 450.54);
      ctx.translate(-354, -297.48);
      ctx.fill(new Path2D(document.querySelector('.bank-drop path').getAttribute('d')));
      ctx.restore();

      ctx.fillStyle = '#0a0a0a';
      ctx.strokeStyle = '#303030';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(40, 192, 1120, 664, 18);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(88, 306);
      ctx.lineTo(1112, 306);
      ctx.moveTo(368, 556);
      ctx.lineTo(1112, 556);
      ctx.stroke();
      ctx.fillStyle = red;
      ctx.fillRect(209, 795, 6, 61);
      ctx.drawImage(image, 80, 345);

      function text(value, x, y, size, font, color, width = 1024) {
        ctx.font = font.replace('1px', `${size}px`);
        ctx.fillStyle = color;
        ctx.fillText(value, x, y, width);
        return ctx.measureText(value).width;
      }
      const titleWidth = text('blood', 88, 268, 48, head, red);
      text(' drive', 88 + titleWidth, 268, 48, head, white);
      ctx.textAlign = 'right';
      text(document.querySelector('.drive-updated').textContent, 1112, 268, 24, body, muted, 700);
      ctx.textAlign = 'left';
      const countWidth = text(document.querySelector('.drive-big').textContent, 368, 450, 128, head, white);
      text(document.querySelector('.drive-of').textContent, 392 + countWidth, 450, 34, body, muted);
      // Leave out the instruction to tap a filled bag on the interactive page.
      const progress = document.querySelector('.drive-copy').textContent.split(' tap ')[0];
      text(progress, 368, 512, 28, body, muted, 744);
      document.querySelectorAll('.drive-stats div').forEach((stat, i) => {
        const x = i === 1 ? 792 : 368;
        const y = i === 2 ? 766 : 636;
        text(stat.querySelector('dd').textContent, x, y, 64, head, white, i === 2 ? 744 : 320);
        text(stat.querySelector('dt').textContent, x, y + 39, 26, body, muted, 320);
      });

      const link = document.createElement('a');
      link.download = 'blood-bank.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (error) {
      console.error(error);
      alert('Could not create the Blood Drive PNG. Please reload the page and try again.');
    } finally {
      button.disabled = false;
    }
  });
})();
