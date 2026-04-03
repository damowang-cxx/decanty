const fs = require('fs');
const path = require('path');

const replacer = (file) => {
    if (!fs.existsSync(file)) return;
    let content = fs.readFileSync(file, 'utf8');
    
    // Fix main backgrounds obscuring the gradient
    content = content.replace(/bg-\[var\(--color-surface\)\]/g, 'bg-transparent');
    
    // Fix remaining hardcoded whites
    content = content.replace(/bg-white\/90/g, 'bg-[var(--color-surface-translucent)]');
    content = content.replace(/bg-white\/80/g, 'bg-[var(--color-surface-backdrop)]');
    content = content.replace(/hover:bg-white/g, 'hover:bg-[var(--color-surface-panel)]');
    content = content.replace(/bg-white/g, 'bg-[var(--color-surface-panel)]');
    content = content.replace(/text-white/g, 'text-white'); // Sometimes text-white on accent is right
    
    // Fix code blocks text color visibility on Dark/Cyberpunk themes
    // Originally: rounded-2xl bg-[var(--color-ink)]/95 px-4 py-3 font-mono text-sm text-[#f7f3ea]
    content = content.replace(/bg-\[var\(--color-ink\)\]\/95/g, 'bg-[var(--color-panel-strong)]');
    content = content.replace(/text-\[#f7f3ea\]/g, 'text-[var(--color-ink)]');
    content = content.replace(/text-\[#b42318\]/g, 'text-[var(--color-red-icon)]');
    content = content.replace(/hover:text-\[#b42318\]/g, 'hover:text-[var(--color-red-icon)]');
    
    fs.writeFileSync(file, content, 'utf8');
};

const baseUrl = 'e:/reveone2/decanty/apps/web/src';
const files = [
    'features/workspace/workspace-shell.tsx',
    'features/workspace/workspace-page.tsx',
    'features/workspace/workspace-root-redirect.tsx',
    'features/workspace/document-view.tsx',
    'features/workspace/document-view-rich.tsx',
];

files.forEach(f => {
    replacer(path.join(baseUrl, f));
});
