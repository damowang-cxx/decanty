const fs = require('fs');
const path = require('path');

const replacer = (file) => {
    let content = fs.readFileSync(file, 'utf8');
    content = content.replace(/rgba\(250,248,243,0\.92\)/g, 'var(--color-surface-translucent)');
    content = content.replace(/rgba\(47,52,55,0\.05\)/g, 'var(--color-surface-hover)');
    content = content.replace(/rgba\(47,52,55,0\.08\)/g, 'var(--color-surface-selected)');
    content = content.replace(/rgba\(247,246,242,0\.88\)/g, 'var(--color-header-bg)');
    content = content.replace(/rgba\(24,25,27,0\.16\)/g, 'var(--color-backdrop)');
    content = content.replace(/rgba\(250,248,243,0\.98\)/g, 'var(--color-sidebar-bg)');
    content = content.replace(/rgba\(255,255,255,0\.55\)/g, 'var(--color-panel-translucent)');
    content = content.replace(/shadow-\[-18px_0_40px_rgba\(31,40,51,0\.08\)\]/g, 'shadow-[var(--shadow-drawer)]');
    
    content = content.replace(/white\/90/g, '[var(--color-surface-translucent)]');
    content = content.replace(/white\/80/g, '[var(--color-surface-backdrop)]');
    content = content.replace(/white\/85/g, '[var(--color-panel-translucent-strong)]');
    content = content.replace(/white\/96/g, '[var(--color-surface-translucent)]');
    content = content.replace(/white\/75/g, '[var(--color-panel-translucent)]');
    content = content.replace(/white\/70/g, '[var(--color-panel-translucent)]');

    content = content.replace(/rgba\(17,24,39,0\.15\)/g, 'var(--color-backdrop)');
    content = content.replace(/rgba\(47,52,55,0\.06\)/g, 'var(--color-surface-hover)');
    content = content.replace(/rgba\(47,52,55,0\.04\)/g, 'var(--color-surface-hover)');
    content = content.replace(/rgba\(255,255,255,0\.7\)/g, 'var(--color-panel-translucent)');
    content = content.replace(/rgba\(255,251,243,0\.96\)/g, 'var(--color-gradient-top)');
    content = content.replace(/rgba\(246,240,229,0\.92\)/g, 'var(--color-gradient-mid)');

    if (file.includes('workspace-shell.tsx') && !content.includes('ThemeSwitcher')) {
        content = content.replace('import { DocumentViewRich } from "./document-view-rich";', 'import { DocumentViewRich } from "./document-view-rich";\nimport { ThemeSwitcher } from "@/components/theme-switcher";');
        content = content.replace(
            '<Sparkles className="h-3.5 w-3.5" />\n          Inspector\n        </button>', 
            '<Sparkles className="h-3.5 w-3.5" />\n          Inspector\n        </button>\n        <ThemeSwitcher />'
        );
    }
    
    fs.writeFileSync(file, content, 'utf8');
};

const baseUrl = 'e:/reveone2/decanty/apps/web/src/features/workspace';
['workspace-shell.tsx', 'document-view.tsx', 'document-view-rich.tsx'].forEach(f => {
    replacer(path.join(baseUrl, f));
});
