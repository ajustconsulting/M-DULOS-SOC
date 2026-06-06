const fs = require('fs');
let css = fs.readFileSync('apps/web/src/index.css', 'utf-8');

const glassOld = `.glass {
    background: rgba(8, 16, 32, 0.55);
    backdrop-filter: blur(20px) saturate(1.4);
    -webkit-backdrop-filter: blur(20px) saturate(1.4);
    border: 1px solid rgba(56, 189, 248, 0.1);
  }

  .glass-light {
    background: rgba(56, 189, 248, 0.05);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border: 1px solid rgba(56, 189, 248, 0.12);
  }

  .glass-card {
    background: rgba(8, 16, 32, 0.6);
    backdrop-filter: blur(24px) saturate(1.5);
    -webkit-backdrop-filter: blur(24px) saturate(1.5);
    border: 1px solid rgba(255, 255, 255, 0.07);
    box-shadow: 0 8px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.06);
  }

  .glow-accent {
    box-shadow: 0 0 30px rgba(56, 189, 248, 0.2), 0 0 60px rgba(56, 189, 248, 0.1);
  }

  .input-glass {
    background: rgba(56, 189, 248, 0.04);
    border: 1px solid rgba(56, 189, 248, 0.15);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    color: white;
    transition: all 0.2s ease;
  }

  .input-glass:focus {
    outline: none;
    border-color: rgba(56, 189, 248, 0.5);
    background: rgba(56, 189, 248, 0.08);
    box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.1);
  }

  .btn-glass-primary {
    background: linear-gradient(135deg, #38bdf8 0%, #0ea5e9 60%, #0284c7 100%);
    border: 1px solid rgba(56, 189, 248, 0.4);
    box-shadow: 0 4px 20px rgba(56, 189, 248, 0.3), inset 0 1px 0 rgba(255,255,255,0.2);
    color: #03080f;
    font-weight: 700;
    transition: all 0.2s ease;
  }

  .btn-glass-primary:hover {
    box-shadow: 0 6px 30px rgba(56, 189, 248, 0.45), inset 0 1px 0 rgba(255,255,255,0.25);
    transform: translateY(-1px);
  }

  .btn-glass-primary:active {
    transform: translateY(0);
  }

  .nav-active {
    background: linear-gradient(135deg, rgba(56,189,248,0.2) 0%, rgba(14,165,233,0.1) 100%);
    border: 1px solid rgba(56, 189, 248, 0.3);
    color: #38bdf8;
    box-shadow: 0 0 20px rgba(56, 189, 248, 0.1);
  }`;

const glassNew = `.glass {
    background: rgba(13, 2, 33, 0.75);
    backdrop-filter: blur(20px) saturate(1.8);
    -webkit-backdrop-filter: blur(20px) saturate(1.8);
    border: 1px solid rgba(0, 243, 255, 0.25);
    box-shadow: 0 0 20px rgba(0, 243, 255, 0.08), inset 0 0 15px rgba(255, 0, 60, 0.05);
  }

  .glass-light {
    background: rgba(0, 243, 255, 0.05);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border: 1px solid rgba(0, 243, 255, 0.2);
  }

  .glass-card {
    background: rgba(8, 3, 20, 0.8);
    backdrop-filter: blur(24px) saturate(2);
    -webkit-backdrop-filter: blur(24px) saturate(2);
    border: 1px solid rgba(255, 0, 60, 0.2);
    border-top: 1px solid rgba(0, 243, 255, 0.35);
    border-bottom: 1px solid rgba(188, 19, 254, 0.2);
    box-shadow: 0 12px 40px rgba(0,0,0,0.8), inset 0 1px 0 rgba(0, 243, 255, 0.15);
  }

  .glow-accent {
    box-shadow: 0 0 30px rgba(255, 0, 60, 0.25), 0 0 60px rgba(0, 243, 255, 0.2);
  }

  .input-glass {
    background: rgba(13, 2, 33, 0.7);
    border: 1px solid rgba(0, 243, 255, 0.3);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    color: #fff;
    transition: all 0.3s ease;
  }

  .input-glass:focus {
    outline: none;
    border-color: rgba(255, 0, 60, 0.7);
    background: rgba(255, 0, 60, 0.1);
    box-shadow: 0 0 0 3px rgba(255, 0, 60, 0.2), 0 0 20px rgba(255, 0, 60, 0.3);
  }

  .btn-glass-primary {
    background: linear-gradient(135deg, #ff003c 0%, #bc13fe 50%, #00f3ff 100%);
    border: 1px solid rgba(255, 255, 255, 0.3);
    box-shadow: 0 4px 20px rgba(255, 0, 60, 0.4), inset 0 1px 0 rgba(255,255,255,0.4);
    color: #fff;
    text-shadow: 0 1px 2px rgba(0,0,0,0.8);
    font-weight: 800;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    transition: all 0.3s cubic-bezier(0.25, 1, 0.5, 1);
  }

  .btn-glass-primary:hover {
    box-shadow: 0 6px 30px rgba(0, 243, 255, 0.5), inset 0 1px 0 rgba(255,255,255,0.5);
    transform: translateY(-2px);
    background: linear-gradient(135deg, #00f3ff 0%, #bc13fe 50%, #ff003c 100%);
  }

  .btn-glass-primary:active {
    transform: translateY(0);
  }

  .nav-active {
    background: linear-gradient(135deg, rgba(255,0,60,0.15) 0%, rgba(0,243,255,0.1) 100%);
    border: 1px solid rgba(0, 243, 255, 0.5);
    color: #00f3ff;
    box-shadow: 0 0 20px rgba(0, 243, 255, 0.3);
    text-shadow: 0 0 8px rgba(0,243,255,0.5);
  }`;

css = css.replace(glassOld, glassNew);

const bgOld = `#app-bg {
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  background: radial-gradient(ellipse at 20% 50%, #0a1e3d 0%, transparent 60%),
              radial-gradient(ellipse at 80% 10%, #0c1f40 0%, transparent 55%),
              radial-gradient(ellipse at 50% 90%, #081428 0%, transparent 60%),
              #03080f;
}

#app-bg::before {
  content: '';
  position: absolute;
  top: -20%;
  left: -10%;
  width: 55%;
  height: 55%;
  background: radial-gradient(circle, rgba(56,189,248,0.06) 0%, transparent 70%);
  animation: blob 12s ease-in-out infinite;
}

#app-bg::after {
  content: '';
  position: absolute;
  bottom: -15%;
  right: -10%;
  width: 50%;
  height: 50%;
  background: radial-gradient(circle, rgba(14,165,233,0.05) 0%, transparent 70%);
  animation: blob 15s ease-in-out infinite reverse;
}`;

const bgNew = `#app-bg {
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  background: radial-gradient(ellipse at 20% 50%, #1a0525 0%, transparent 60%),
              radial-gradient(ellipse at 80% 10%, #0d0221 0%, transparent 55%),
              radial-gradient(ellipse at 50% 90%, #021a24 0%, transparent 60%),
              #050505;
}

#app-bg::before {
  content: '';
  position: absolute;
  top: -20%;
  left: -10%;
  width: 55%;
  height: 55%;
  background: radial-gradient(circle, rgba(255,0,60,0.12) 0%, transparent 70%);
  animation: blob 12s ease-in-out infinite;
}

#app-bg::after {
  content: '';
  position: absolute;
  bottom: -15%;
  right: -10%;
  width: 50%;
  height: 50%;
  background: radial-gradient(circle, rgba(0,243,255,0.1) 0%, transparent 70%);
  animation: blob 15s ease-in-out infinite reverse;
}`;

css = css.replace(bgOld, bgNew);

// Scrollbar
css = css.replace("rgba(56, 189, 248, 0.3)", "rgba(0, 243, 255, 0.4)");
css = css.replace("rgba(56, 189, 248, 0.25)", "rgba(255, 0, 60, 0.6)");
css = css.replace("background-color: #03080f;", "background-color: #030108;");

fs.writeFileSync('apps/web/src/index.css', css);
console.log('Cyberpunk CSS applied');
