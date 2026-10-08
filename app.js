/**
 * YouTube Combo - 多視窗播放器
 * 同時觀看 6 個 YouTube 直播或影片
 */

class YouTubeCombo {
    constructor() {
        this.videoCount = 6;
        this.videoUrls = Array(this.videoCount).fill('');
        this.isMuted = false;
        this.isFullscreen = false;
        
        this.init();
    }

    init() {
        this.cacheElements();
        this.bindEvents();
        this.loadSettings();
        this.checkUrlParams();
        this.renderVideoGrid();
        this.renderVideoInputs();
        this.updateLoadedCount();
    }

    cacheElements() {
        this.videoGrid = document.getElementById('videoGrid');
        this.settingsOverlay = document.getElementById('settingsOverlay');
        this.settingsBtn = document.getElementById('settingsBtn');
        this.closeSettingsBtn = document.getElementById('closeSettingsBtn');
        this.videoInputs = document.getElementById('videoInputs');
        this.applyBtn = document.getElementById('applyBtn');
        this.clearAllBtn = document.getElementById('clearAllBtn');
        this.shareBtn = document.getElementById('shareBtn');
        this.muteAllBtn = document.getElementById('muteAllBtn');
        this.fullscreenBtn = document.getElementById('fullscreenBtn');
        this.expandedOverlay = document.getElementById('expandedOverlay');
        this.expandedClose = document.getElementById('expandedClose');
        this.expandedVideo = document.getElementById('expandedVideo');
        this.loadedCount = document.getElementById('loadedCount');
        this.toastContainer = document.getElementById('toastContainer');
    }

    bindEvents() {
        // Settings panel
        this.settingsBtn.addEventListener('click', () => this.openSettings());
        this.closeSettingsBtn.addEventListener('click', () => this.closeSettings());
        this.settingsOverlay.addEventListener('click', (e) => {
            if (e.target === this.settingsOverlay) this.closeSettings();
        });
        
        // Settings actions
        this.applyBtn.addEventListener('click', () => this.applySettings());
        this.clearAllBtn.addEventListener('click', () => this.clearAllUrls());
        this.shareBtn.addEventListener('click', () => this.shareSettings());
        
        // Toolbar actions
        this.muteAllBtn.addEventListener('click', () => this.toggleMuteAll());
        this.fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());
        
        // Expanded video
        this.expandedClose.addEventListener('click', () => this.closeExpandedVideo());
        this.expandedOverlay.addEventListener('click', (e) => {
            if (e.target === this.expandedOverlay) this.closeExpandedVideo();
        });
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeydown(e));
        
        // Fullscreen change
        document.addEventListener('fullscreenchange', () => this.onFullscreenChange());
    }

    // URL Parsing
    extractVideoId(url) {
        if (!url) return null;
        url = String(url).trim();
        if (!url) return null;
        
        const patterns = [
            /(?:youtube(?:-nocookie)?\.com\/watch\?v=|youtu\.be\/|youtube(?:-nocookie)?\.com\/embed\/|youtube(?:-nocookie)?\.com\/live\/)([a-zA-Z0-9_-]{11})/,
            /^([a-zA-Z0-9_-]{11})$/
        ];
        
        for (const pattern of patterns) {
            const match = url.match(pattern);
            if (match) return match[1];
        }
        return null;
    }

    getEmbedUrl(videoId) {
        if (!videoId) return null;
        return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=1&enablejsapi=1&rel=0`;
    }

    // Video Grid
    renderVideoGrid() {
        this.videoGrid.innerHTML = '';
        
        for (let i = 0; i < this.videoCount; i++) {
            const cell = document.createElement('div');
            cell.className = 'video-cell';
            cell.dataset.index = i;
            
            const videoId = this.extractVideoId(this.videoUrls[i]);
            
            if (videoId) {
                cell.innerHTML = `
                    <span class="video-number">${i + 1}</span>
                    <button type="button" class="expand-btn" title="放大影片" aria-label="放大影片 ${i + 1}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>
                        </svg>
                    </button>
                    <iframe 
                        src="${this.getEmbedUrl(videoId)}" 
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowfullscreen
                        loading="lazy"
                    ></iframe>
                `;
                
                cell.querySelector('.expand-btn').addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.expandVideo(videoId);
                });
            } else {
                cell.className = 'video-cell empty';
                cell.innerHTML = `
                    <svg class="empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <rect x="2" y="4" width="20" height="16" rx="2"/>
                        <path d="M10 9l5 3-5 3V9z"/>
                    </svg>
                    <span class="empty-text">點擊設定影片 ${i + 1}</span>
                `;
                cell.setAttribute('role', 'button');
                cell.setAttribute('tabindex', '0');
                cell.setAttribute('aria-label', `設定影片 ${i + 1}`);
                cell.addEventListener('click', () => this.openSettings());
                cell.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        this.openSettings();
                    }
                });
            }
            
            this.videoGrid.appendChild(cell);
        }
    }

    // Settings Panel
    renderVideoInputs() {
        this.videoInputs.innerHTML = '';
        
        for (let i = 0; i < this.videoCount; i++) {
            const group = document.createElement('div');
            group.className = 'video-input-group';
            group.innerHTML = `
                <label class="video-input-label" for="videoInput${i}">
                    <span class="number-badge">${i + 1}</span>
                    影片 ${i + 1}
                </label>
                <div class="video-input-wrapper">
                    <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"/>
                        <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/>
                    </svg>
                    <input 
                        type="text" 
                        class="video-input" 
                        id="videoInput${i}"
                        data-index="${i}"
                        placeholder="輸入 YouTube 網址..."
                        autocomplete="off"
                        spellcheck="false"
                    >
                    <button type="button" class="clear-input-btn" data-index="${i}" title="清空" aria-label="清空影片 ${i + 1}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"/>
                            <line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                    </button>
                </div>
                <div class="video-input-error" id="videoError${i}" role="alert" aria-live="polite" hidden></div>
            `;
            
            const input = group.querySelector('.video-input');
            // 用 DOM 屬性賦值，避免把使用者輸入（含分享連結帶入的內容）拼進 HTML 造成屬性注入 XSS
            input.value = this.videoUrls[i] || '';
            input.addEventListener('input', (e) => {
                this.videoUrls[e.target.dataset.index] = e.target.value;
                this.validateVideoInput(i);
            });
            input.addEventListener('blur', () => this.validateVideoInput(i));
            
            const clearBtn = group.querySelector('.clear-input-btn');
            clearBtn.addEventListener('click', () => {
                input.value = '';
                this.videoUrls[i] = '';
                this.validateVideoInput(i);
            });
            
            this.videoInputs.appendChild(group);
        }
    }

    // 驗證單一輸入欄：非空且無法解析出影片 ID 時顯示中文錯誤；回傳是否有效
    validateVideoInput(i) {
        const input = document.getElementById(`videoInput${i}`);
        const err = document.getElementById(`videoError${i}`);
        if (!input || !err) return true;
        const value = input.value.trim();
        const invalid = value !== '' && !this.extractVideoId(value);
        input.classList.toggle('invalid', invalid);
        if (invalid) {
            input.setAttribute('aria-invalid', 'true');
            input.setAttribute('aria-describedby', err.id);
            err.textContent = '這不是有效的 YouTube 網址，請貼上 youtube.com/watch?v=…、youtu.be/… 或 11 碼影片 ID';
            err.hidden = false;
        } else {
            input.removeAttribute('aria-invalid');
            input.removeAttribute('aria-describedby');
            err.textContent = '';
            err.hidden = true;
        }
        return !invalid;
    }

    openSettings() {
        this.settingsOverlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    closeSettings() {
        this.settingsOverlay.classList.remove('active');
        document.body.style.overflow = '';
    }

    applySettings() {
        const badIdx = [];
        for (let i = 0; i < this.videoCount; i++) {
            if (!this.validateVideoInput(i)) badIdx.push(i);
        }
        if (badIdx.length > 0) {
            this.showToast(`影片 ${badIdx.map(n => n + 1).join('、')} 的網址無效，請修正後再套用`, 'error');
            const first = document.getElementById(`videoInput${badIdx[0]}`);
            if (first) first.focus();
            return;
        }
        this.saveSettings();
        this.renderVideoGrid();
        this.updateLoadedCount();
        this.closeSettings();
        this.showToast('設定已套用', 'success');
    }

    clearAllUrls() {
        this.videoUrls = Array(this.videoCount).fill('');
        this.renderVideoInputs();
        this.showToast('已清空所有網址', 'info');
    }

    // Storage
    saveSettings() {
        localStorage.setItem('youtubeComboUrls', JSON.stringify(this.videoUrls));
    }

    loadSettings() {
        const saved = localStorage.getItem('youtubeComboUrls');
        if (saved) {
            try {
                const urls = JSON.parse(saved);
                if (Array.isArray(urls) && urls.length === this.videoCount) {
                    this.videoUrls = urls.map(u => (typeof u === 'string' ? u.slice(0, 300) : ''));
                }
            } catch (e) {
                console.error('Failed to load settings:', e);
            }
        }
    }

    // URL Parameters
    checkUrlParams() {
        const params = new URLSearchParams(window.location.search);
        const videos = params.get('videos');
        
        if (videos) {
            try {
                const urls = videos.split(',').map(decodeURIComponent);
                for (let i = 0; i < Math.min(urls.length, this.videoCount); i++) {
                    // 分享連結中「存在但為空字串」的欄位代表分享者刻意留空，
                    // 必須覆蓋掉（可能殘留自 localStorage 的）舊值，
                    // 否則收到連結的人打開後會看到自己先前設定的舊影片復活，
                    // 而不是連結實際指定的內容。
                    this.videoUrls[i] = String(urls[i] || '').slice(0, 300);
                }
                this.saveSettings();
            } catch (e) {
                console.error('Failed to parse URL params:', e);
            }
        }
    }

    shareSettings() {
        const validUrls = this.videoUrls.filter(url => this.extractVideoId(url));
        
        if (validUrls.length === 0) {
            this.showToast('請先輸入至少一個有效的 YouTube 網址', 'error');
            return;
        }
        
        const videoIds = this.videoUrls.map(url => {
            const id = this.extractVideoId(url);
            return id || '';
        });
        
        const shareUrl = `${window.location.origin}${window.location.pathname}?videos=${videoIds.join(',')}`;
        
        navigator.clipboard.writeText(shareUrl).then(() => {
            this.showToast('分享連結已複製到剪貼簿', 'success');
        }).catch(() => {
            this.showToast('複製失敗，請手動複製', 'error');
        });
    }

    // Expand Video
    expandVideo(videoId) {
        this.expandedVideo.innerHTML = `
            <iframe 
                src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&enablejsapi=1"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowfullscreen
            ></iframe>
        `;
        this.expandedOverlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    closeExpandedVideo() {
        this.expandedOverlay.classList.remove('active');
        this.expandedVideo.innerHTML = '';
        document.body.style.overflow = '';
    }

    // Mute/Fullscreen
    toggleMuteAll() {
        this.isMuted = !this.isMuted;
        this.muteAllBtn.classList.toggle('muted', this.isMuted);
        
        const iframes = this.videoGrid.querySelectorAll('iframe');
        iframes.forEach(iframe => {
            const src = new URL(iframe.src);
            src.searchParams.set('mute', this.isMuted ? '1' : '0');
            iframe.src = src.toString();
        });
        
        this.showToast(this.isMuted ? '已全部靜音' : '已取消靜音', 'info');
    }

    toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(err => {
                this.showToast('無法進入全螢幕模式', 'error');
            });
        } else {
            document.exitFullscreen();
        }
    }

    onFullscreenChange() {
        this.isFullscreen = !!document.fullscreenElement;
        document.body.classList.toggle('fullscreen-mode', this.isFullscreen);
    }

    // Keyboard Shortcuts
    handleKeydown(e) {
        if (e.key === 'Escape') {
            if (this.expandedOverlay.classList.contains('active')) {
                this.closeExpandedVideo();
            } else if (this.settingsOverlay.classList.contains('active')) {
                this.closeSettings();
            }
        }
        
        if (e.key === 'f' && !e.target.matches('input, textarea')) {
            this.toggleFullscreen();
        }
        
        if (e.key === 'm' && !e.target.matches('input, textarea')) {
            this.toggleMuteAll();
        }
    }

    // Helpers
    updateLoadedCount() {
        const count = this.videoUrls.filter(url => this.extractVideoId(url)).length;
        this.loadedCount.textContent = count;
    }

    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        
        this.toastContainer.appendChild(toast);
        
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(20px)';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
}

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    window.app = new YouTubeCombo();
});
