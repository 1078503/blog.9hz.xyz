/**
 * blog-9hz-xyz 主题交互脚本
 * 1. 浅色 / 深色模式切换（本地记忆 + 跟随系统）
 * 2. 正文中的 YouTube / Bilibili / 直链视频自动嵌入
 * 3. 代码块语言标识与一键复制
 * 4. 中英文 / 中文数字自动排版（盘古式空格）
 */
(function () {
    'use strict';

    var root = document.documentElement;
    var THEME_KEY = 'theme';
    var toggleBtn = null;

    /* ------------------------------------------------------------------
     * 浅色 / 深色模式
     * ------------------------------------------------------------------ */
    function getSavedTheme() {
        try {
            var saved = localStorage.getItem(THEME_KEY);
            return saved === 'dark' || saved === 'light' ? saved : null;
        } catch (e) {
            return null;
        }
    }

    function syncToggle(theme) {
        if (!toggleBtn) return;
        var isDark = theme === 'dark';
        toggleBtn.setAttribute('aria-pressed', String(isDark));
        toggleBtn.setAttribute('title', isDark ? '切换到浅色模式' : '切换到深色模式');
        toggleBtn.setAttribute('aria-label', isDark ? '切换到浅色模式' : '切换到深色模式');
    }

    function applyTheme(theme, persist) {
        root.setAttribute('data-theme', theme);
        if (persist) {
            try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
        }
        syncToggle(theme);
    }

    function initThemeToggle() {
        toggleBtn = document.getElementById('theme-toggle');
        syncToggle(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

        if (toggleBtn) {
            toggleBtn.addEventListener('click', function () {
                var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
                applyTheme(next, true);
            });
        }

        if (!window.matchMedia) return;
        var mq = window.matchMedia('(prefers-color-scheme: dark)');
        var onSystemChange = function (event) {
            if (getSavedTheme() === null) {
                applyTheme(event.matches ? 'dark' : 'light', false);
            }
        };
        if (typeof mq.addEventListener === 'function') {
            mq.addEventListener('change', onSystemChange);
        } else if (typeof mq.addListener === 'function') {
            mq.addListener(onSystemChange);
        }
    }

    /* ------------------------------------------------------------------
     * 正文中的 YouTube / Bilibili / 直链视频自动嵌入
     * ------------------------------------------------------------------ */
    function initMediaEmbeds() {
        var content = document.querySelector('.post-content');
        if (!content) return;

        function mount(link, element) {
            var wrapper = document.createElement('div');
            wrapper.className = 'video-container';
            wrapper.appendChild(element);

            var parentP = link.closest('p');
            var isOnlyChild = parentP &&
                parentP.children.length === 1 &&
                parentP.textContent.trim() === link.textContent.trim();
            if (isOnlyChild) {
                parentP.replaceWith(wrapper);
            } else {
                link.replaceWith(wrapper);
            }
        }

        content.querySelectorAll('a[href]').forEach(function (link) {
            var href = link.href;

            // YouTube
            var youtube = href.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/);
            if (youtube && youtube[1]) {
                var yt = document.createElement('iframe');
                yt.src = 'https://www.youtube-nocookie.com/embed/' + youtube[1];
                yt.title = 'YouTube video player';
                yt.dataset.sourceUrl = href;
                yt.dataset.youtubeId = youtube[1];
                yt.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture');
                yt.setAttribute('allowfullscreen', '');
                yt.setAttribute('loading', 'lazy');
                mount(link, yt);
                return;
            }

            // Bilibili
            var bili = href.match(/bilibili\.com\/video\/(BV[1-9A-Za-z]+)/) || href.match(/(BV[1-9A-Za-z]{10})/);
            if (bili && bili[1]) {
                var biliFrame = document.createElement('iframe');
                biliFrame.src = '//player.bilibili.com/player.html?bvid=' + bili[1] + '&page=1&high_quality=1&danmaku=1';
                biliFrame.dataset.sourceUrl = href;
                biliFrame.setAttribute('scrolling', 'no');
                biliFrame.setAttribute('border', '0');
                biliFrame.setAttribute('frameborder', 'no');
                biliFrame.setAttribute('allowfullscreen', '');
                biliFrame.setAttribute('loading', 'lazy');
                mount(link, biliFrame);
                return;
            }

            // 直链视频
            if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(href)) {
                var video = document.createElement('video');
                video.controls = true;
                video.preload = 'none';
                video.playsInline = true;
                video.dataset.sourceUrl = href;
                video.src = href;
                mount(link, video);
            }
        });
    }

    /* ------------------------------------------------------------------
     * 媒体懒加载与加载失败提示
     * ------------------------------------------------------------------ */
    function resolveMediaUrl(url) {
        try {
            return new URL(url, window.location.href).href;
        } catch (e) {
            return url;
        }
    }

    function createMediaError(url) {
        var box = document.createElement('span');
        box.className = 'media-error';
        box.appendChild(document.createTextNode('外部链接 '));

        var absolute = resolveMediaUrl(url || '');
        if (/^https?:\/\//i.test(absolute)) {
            var link = document.createElement('a');
            link.href = absolute;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = absolute;
            box.appendChild(link);
        } else {
            box.appendChild(document.createTextNode(absolute));
        }

        box.appendChild(document.createTextNode(' 加载失败。'));
        return box;
    }

    function handleMediaError(element) {
        if (!element || element.dataset.mediaErrorHandled === '1') return;
        element.dataset.mediaErrorHandled = '1';

        var source = element.querySelector ? element.querySelector('source') : null;
        var url = element.dataset.sourceUrl ||
            element.currentSrc ||
            element.getAttribute('src') ||
            (source && (source.getAttribute('src') || source.getAttribute('data-src'))) || '';

        var container = element.closest ? element.closest('.video-container') : null;
        var target = container || element;
        if (!target.parentNode) return;
        target.replaceWith(createMediaError(url));
    }

    function initLazyMedia() {
        var content = document.querySelector('.post-content');
        if (!content) return;

        content.querySelectorAll('img').forEach(function (img) {
            if (!img.hasAttribute('loading')) img.setAttribute('loading', 'lazy');
            if (!img.hasAttribute('decoding')) img.setAttribute('decoding', 'async');
        });

        content.querySelectorAll('iframe').forEach(function (frame) {
            if (!frame.hasAttribute('loading')) frame.setAttribute('loading', 'lazy');
        });

        var videos = content.querySelectorAll('video');
        videos.forEach(function (video) {
            if (!video.hasAttribute('preload')) video.setAttribute('preload', 'none');
            if (!video.hasAttribute('playsinline')) video.setAttribute('playsinline', '');
        });

        if (!videos.length) return;

        function warmVideo(video) {
            if (video.dataset.lazyStarted === '1') return;
            video.dataset.lazyStarted = '1';
            if (video.getAttribute('preload') === 'none') {
                video.setAttribute('preload', 'metadata');
                video.load();
            }
        }

        if ('IntersectionObserver' in window) {
            var observer = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (entry.isIntersecting) {
                        warmVideo(entry.target);
                        observer.unobserve(entry.target);
                    }
                });
            }, { rootMargin: '200px 0px' });

            videos.forEach(function (video) {
                observer.observe(video);
            });
        } else {
            videos.forEach(warmVideo);
        }
    }

    function initMediaFallback() {
        document.addEventListener('error', function (event) {
            var target = event.target;
            if (!target || target.nodeType !== 1) return;

            var tag = target.tagName;
            if (tag !== 'IMG' && tag !== 'IFRAME' && tag !== 'VIDEO') return;
            if (!target.closest || !target.closest('.post-content')) return;

            handleMediaError(target);
        }, true);

        // 处理脚本执行前已经加载失败的图片
        document.querySelectorAll('.post-content img').forEach(function (img) {
            if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) {
                handleMediaError(img);
            }
        });
    }

    function initYouTubeFallback() {
        var frames = document.querySelectorAll('.post-content iframe[data-youtube-id]');
        if (!frames.length) return;

        frames.forEach(function (frame) {
            var videoId = frame.getAttribute('data-youtube-id');
            if (!videoId) return;

            var settled = false;
            var probe = new Image();
            var timer = setTimeout(fail, 9000);

            function cleanup() {
                clearTimeout(timer);
                probe.onload = null;
                probe.onerror = null;
            }

            function fail() {
                if (settled) return;
                settled = true;
                cleanup();
                handleMediaError(frame);
            }

            function pass() {
                if (settled) return;
                // 无效 / 不可用视频的缩略图会返回 120x90 的默认占位图
                if (probe.naturalWidth <= 120 || probe.naturalHeight <= 90) {
                    fail();
                    return;
                }
                settled = true;
                cleanup();
            }

            probe.onload = pass;
            probe.onerror = fail;
            probe.src = 'https://i.ytimg.com/vi/' + encodeURIComponent(videoId) + '/hqdefault.jpg';
        });
    }

    /* ------------------------------------------------------------------
     * 复制文本（优先 Clipboard API，降级 execCommand）
     * ------------------------------------------------------------------ */
    function copyText(text) {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text);
        }
        return new Promise(function (resolve, reject) {
            var textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.setAttribute('readonly', '');
            textarea.style.position = 'fixed';
            textarea.style.top = '-9999px';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            try {
                var ok = document.execCommand('copy');
                if (ok) { resolve(); } else { reject(new Error('copy failed')); }
            } catch (err) {
                reject(err);
            } finally {
                document.body.removeChild(textarea);
            }
        });
    }

    /* ------------------------------------------------------------------
     * 代码块语言标签与复制按钮
     * ------------------------------------------------------------------ */
    function initCodeBlocks() {
        var preBlocks = document.querySelectorAll('.post-content pre');
        preBlocks.forEach(function (pre) {
            var code = pre.querySelector('code');
            var lang = '';

            if (code) {
                var classes = (code.className || '').split(/\s+/);
                for (var i = 0; i < classes.length; i++) {
                    if (classes[i].indexOf('language-') === 0) {
                        lang = classes[i].slice('language-'.length);
                        break;
                    }
                    if (classes[i].indexOf('lang-') === 0) {
                        lang = classes[i].slice('lang-'.length);
                        break;
                    }
                }
                if (!lang && code.dataset && code.dataset.lang) {
                    lang = code.dataset.lang;
                }
            }
            if (!lang) {
                var preClasses = (pre.className || '').split(/\s+/);
                for (var j = 0; j < preClasses.length; j++) {
                    if (preClasses[j].indexOf('language-') === 0) {
                        lang = preClasses[j].slice('language-'.length);
                        break;
                    }
                }
            }

            if (lang) {
                var label = document.createElement('span');
                label.className = 'code-lang-label';
                label.textContent = lang;
                pre.appendChild(label);
            }

            var button = document.createElement('button');
            button.type = 'button';
            button.className = 'copy-code-btn';
            button.textContent = '复制';
            button.setAttribute('aria-label', '复制代码');
            var resetTimer = null;

            button.addEventListener('click', function () {
                var target = pre.querySelector('code') || pre;
                var text = target.innerText;

                copyText(text).then(function () {
                    button.textContent = '已复制';
                    button.classList.add('is-copied');
                }).catch(function () {
                    button.textContent = '复制失败';
                    button.classList.add('is-error');
                }).then(function () {
                    clearTimeout(resetTimer);
                    resetTimer = setTimeout(function () {
                        button.textContent = '复制';
                        button.classList.remove('is-copied', 'is-error');
                    }, 1800);
                });
            });

            pre.appendChild(button);
        });
    }

    /* ------------------------------------------------------------------
     * 中英文 / 中文数字自动排版（盘古式空格）
     * 只在中日韩字符与拉丁字母 / 数字之间补空格，不拆分英文单词与数字
     * ------------------------------------------------------------------ */
    var CJK_RANGE = '\\u2e80-\\u2eff\\u3040-\\u30ff\\u3400-\\u4dbf\\u4e00-\\u9fff\\uf900-\\ufaff';
    var CJK_TEST = new RegExp('[' + CJK_RANGE + ']');
    var CJK_TO_LATIN = new RegExp('([' + CJK_RANGE + '])([A-Za-z0-9])', 'g');
    var LATIN_TO_CJK = new RegExp('([A-Za-z0-9])([' + CJK_RANGE + '])', 'g');
    var MULTI_SPACE = /[ \t]{2,}/g;
    var SKIP_TAGS = ['CODE', 'PRE', 'SCRIPT', 'STYLE', 'IFRAME', 'VIDEO', 'BUTTON', 'KBD', 'SAMP', 'SVG', 'TEXTAREA', 'NOSCRIPT'];

    function autoSpaceTextNode(node) {
        var text = node.nodeValue;
        if (!text || !CJK_TEST.test(text)) return;

        var next = text
            .replace(CJK_TO_LATIN, '$1 $2')
            .replace(LATIN_TO_CJK, '$1 $2')
            .replace(MULTI_SPACE, ' ');

        if (next !== text) {
            node.nodeValue = next;
        }
    }

    function walkTextNodes(element) {
        if (!element || element.nodeType !== 1) return;
        if (SKIP_TAGS.indexOf(element.tagName) !== -1) return;
        if (element.classList && element.classList.contains('no-autospace')) return;

        var child = element.firstChild;
        while (child) {
            if (child.nodeType === 3) {
                autoSpaceTextNode(child);
            } else if (child.nodeType === 1) {
                walkTextNodes(child);
            }
            child = child.nextSibling;
        }
    }

    function initAutoSpace() {
        var roots = document.querySelectorAll('.post-content, .post-detail-title, .post-title');
        roots.forEach(function (element) {
            walkTextNodes(element);
        });
    }

    /* 使用 Hugo 生成的分页链接，兼容站点路径和分页路径设置。 */
    function initPaginationControls() {
        var forms = document.querySelectorAll('.page-jump[data-pager-list]');
        if (!forms.length) return;
        forms.forEach(function (form) {
            var input = form.querySelector('.page-jump-input');
            var urls;
            try { urls = JSON.parse(form.dataset.pagerList); } catch (e) { return; }
            if (!input || !Array.isArray(urls) || !urls.length) return;
            input.disabled = false;
            input.addEventListener('focus', function () {
                input.value = '';
                input.setCustomValidity('');
            });
            function navigate() {
                var page = Number(input.value);
                if (!Number.isInteger(page) || page < 1 || page > urls.length) {
                    input.setCustomValidity('请输入 1 到 ' + urls.length + ' 之间的页码');
                    input.reportValidity();
                    return;
                }
                input.setCustomValidity('');
                window.location.assign(urls[page - 1]);
            }
            input.addEventListener('input', function () { input.setCustomValidity(''); });
            form.addEventListener('submit', function (event) { event.preventDefault(); navigate(); });
        });
        document.addEventListener('keydown', function (event) {
            var active = document.activeElement;
            if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT' || (active.tagName === 'BUTTON' && active.id !== 'theme-toggle') || active.isContentEditable)) return;
            if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            var link = document.querySelector(event.key === 'ArrowLeft' ? '.pagination [rel="prev"]' : '.pagination [rel="next"]');
            if (!link) return;
            event.preventDefault();
            window.location.assign(link.href);
        });
    }

    function init() {
        initPaginationControls();
        initThemeToggle();
        initMediaFallback();
        initMediaEmbeds();
        initLazyMedia();
        initYouTubeFallback();
        initCodeBlocks();
        initAutoSpace();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
