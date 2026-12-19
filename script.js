/* Amrita Vaish portfolio — interactions and animated background */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var motionOff = reduceMotion.matches;
  if (!motionOff) document.documentElement.classList.add('js-anim');

  /* ------------------------------------------------------------
     0. Motion helpers: scroll reveal + staggered words
        Reusable for any element. Uses opacity and transform only.
     ------------------------------------------------------------ */
  function watchVisible(el, threshold, onVisible) {
    if (motionOff || !('IntersectionObserver' in window)) {
      onVisible();
      return;
    }
    var io = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          onVisible();
          obs.disconnect();
        }
      });
    }, { threshold: threshold });
    io.observe(el);
  }

  /* Fade in and slide up a block once, when about 20% of it is visible */
  function revealBlock(el, delayMs, threshold) {
    if (!el) return;
    el.setAttribute('data-reveal', '');
    if (delayMs) el.style.setProperty('--reveal-delay', delayMs + 'ms');
    var th = typeof threshold === 'number' ? threshold : 0.2;
    watchVisible(el, th, function () { el.classList.add('is-revealed'); });
  }

  /* Split text into word spans, keeping inner elements (e.g. script words) intact */
  function splitWords(el) {
    if (!el || el.querySelector('.word')) return;
    var frag = document.createDocumentFragment();
    var index = 0;
    var pushWord = function (node) {
      var word = document.createElement('span');
      word.className = 'word';
      word.style.setProperty('--wi', index++);
      word.appendChild(node);
      frag.appendChild(word);
    };
    Array.prototype.slice.call(el.childNodes).forEach(function (node) {
      if (node.nodeType === 3) {
        node.nodeValue.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(part));
          else pushWord(document.createTextNode(part));
        });
      } else if (node.nodeType === 1) {
        pushWord(node);
      }
    });
    el.textContent = '';
    el.appendChild(frag);
    el.classList.add('word-reveal');
  }

  /* Reveal a heading word by word (0.08s stagger comes from CSS) */
  function revealWords(el) {
    if (!el) return;
    splitWords(el);
    watchVisible(el, 0.2, function () { el.classList.add('is-revealed'); });
  }

  /* Project cards: stagger cards by 0.1s and bullets by 0.12s */
  function revealProjectCards() {
    Array.prototype.forEach.call(document.querySelectorAll('#projects-grid, .projects-more .Projects-module__tl4Q0a__grid'), function (grid) {
      var cards = Array.prototype.slice.call(grid.querySelectorAll(':scope > .project-card'));
      cards.forEach(function (card, i) {
        Array.prototype.forEach.call(card.querySelectorAll('.project-points li'), function (li, j) {
          li.style.setProperty('--si', j);
        });
        revealBlock(card, i * 100);
      });
    });
  }

  /* Scroll progress bar + sidebar shadow after the hero */
  function initScrollUi() {
    var bar = document.createElement('div');
    bar.id = 'scroll-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    var sidebar = document.querySelector('.Sidebar-module__WZVnLW__sidebar');
    var hero = document.getElementById('home');
    var ticking = false;
    var update = function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var y = window.scrollY || doc.scrollTop || 0;
      var progress = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      bar.style.transform = 'scaleX(' + progress + ')';
      var heroEnd = hero ? hero.offsetTop + hero.offsetHeight - 80 : 100;
      if (sidebar) sidebar.classList.toggle('is-scrolled', y > heroEnd);
    };
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { ticking = false; update(); });
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* Wire reveals for static content */
  function initReveals() {
    Array.prototype.forEach.call(document.querySelectorAll('.Section-module__BZ7-0a__section, .Programming-module__DLN_XW__section'), function (sec) {
      if (sec.id === 'home') return;
      var h = sec.offsetHeight || 1;
      var th = Math.max(0.01, Math.min(0.2, (window.innerHeight * 0.2) / h));
      revealBlock(sec, 0, th);
    });

    Array.prototype.forEach.call(document.querySelectorAll('.Section-module__BZ7-0a__title, .Education-module__1yUv-a__sectionTitle, .Contact-module__DIbnYa__subtitle, .home-module__Hx0lNG__heroName'), function (heading) {
      revealWords(heading);
    });
  }

  /* ------------------------------------------------------------
     1. Animated tile background (same look as the reference site)
        A grid of faint metric tiles, green for positive changes and
        red for negative ones, masked away behind content blocks.
     ------------------------------------------------------------ */
  var canvas = document.getElementById('bg-canvas');
  var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;

  if (ctx) {
    var SYMBOLS = ['LLM', 'AGENT', 'RAG', 'MCP', 'LORA', 'RLHF', 'GRPO', 'DPO', 'SFT', 'VLM', 'EMBED', 'EVAL', 'TOKEN', 'MoE', 'CLIP'];
    var GREEN = 'rgba(14,203,129,';
    var RED = 'rgba(246,70,93,';
    var WHITE = 'rgba(234,236,239,';
    var COLS = 10;
    var ROWS = 6;
    var W = 0, H = 0, offX = 0, cols = COLS, rows = ROWS;
    var quiet = [];
    var rafId = 0;
    var startTime = performance.now();

    function hash(n) {
      var t = Math.sin(12.9898 * (n + 1) + 1.7) * 43758.5453;
      return t - Math.floor(t);
    }

    function pctAt(i, t) {
      return 3.2 * Math.sin(0.13 * t + 1.7 * i) + 1.4 * Math.sin(0.31 * t + 0.9 * i);
    }

    function scoreAt(i, t) {
      var base = 60 + 38 * hash(i + 40);
      return base + pctAt(i, t) * 0.6;
    }

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var aside = document.querySelector('aside');
      offX = W > 1000 && aside ? Math.min(280, Math.max(220, 0.18 * W)) : 0;
    }

    function measureQuiet() {
      var nodes = document.querySelectorAll('[data-bg-quiet]');
      quiet = [];
      for (var i = 0; i < nodes.length; i++) {
        var r = nodes[i].getBoundingClientRect();
        if (r.bottom > 0 && r.top < H && r.right > 0 && r.left < W && r.width > 0 && r.height > 0) {
          quiet.push(r);
        }
      }
    }

    function draw(t) {
      var mobile = W <= 1000;
      cols = mobile ? 4 : COLS;
      rows = mobile ? 8 : ROWS;

      ctx.clearRect(0, 0, W, H);
      ctx.font = '10px "IBM Plex Mono", ui-monospace, monospace';
      ctx.textBaseline = 'middle';

      var tileW = (W - offX) / cols;
      var tileH = H / rows;

      /* one tile flashes brighter every 1.6 seconds */
      var slot = Math.floor(t / 1.6);
      var flashIndex = hash(slot + 7) > 0.35 ? Math.floor(hash(slot + 11) * cols * rows) : -1;
      var flashAge = (t % 1.6) / 1.6;

      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          var i = r * cols + c;
          var p = pctAt(i, t);
          var col = p >= 0 ? GREEN : RED;
          var x = offX + c * tileW + 2;
          var y = r * tileH + 2;
          var w = tileW - 4;
          var h = tileH - 4;

          ctx.fillStyle = col + (0.05 + 0.11 * Math.min(1, Math.abs(p) / 4)).toFixed(3) + ')';
          ctx.fillRect(x, y, w, h);

          if (i === flashIndex) {
            ctx.fillStyle = col + (0.18 * (1 - flashAge)).toFixed(3) + ')';
            ctx.fillRect(x, y, w, h);
          }

          var pad = 8;
          var sym = SYMBOLS[(i * 5 + 3) % SYMBOLS.length];

          ctx.textAlign = 'left';
          ctx.fillStyle = WHITE + '.22)';
          ctx.fillText(sym, x + pad, y + 15);

          ctx.textAlign = 'right';
          ctx.fillStyle = col + '.45)';
          ctx.fillText((p >= 0 ? '+' : '') + p.toFixed(2) + '%', x + w - pad, y + 15);

          ctx.fillStyle = WHITE + '.17)';
          ctx.fillText(scoreAt(i, t).toFixed(1), x + w - pad, y + h - 13);

          ctx.textAlign = 'left';
          ctx.fillStyle = WHITE + '.13)';
          ctx.fillText('score', x + pad, y + h - 13);
        }
      }

      /* soften the tiles behind readable content */
      ctx.globalCompositeOperation = 'destination-out';
      for (var q = 0; q < quiet.length; q++) {
        var rect = quiet[q];
        var wide = rect.width > W * 0.6;
        var layers = wide ? [[40, 0.35], [20, 0.35], [0, 0.5]] : [[30, 0.3], [16, 0.3], [0, 0.45]];
        for (var l = 0; l < layers.length; l++) {
          var e = layers[l];
          ctx.fillStyle = 'rgba(0,0,0,' + e[1] + ')';
          ctx.fillRect(rect.left - e[0], rect.top - e[0], rect.width + 2 * e[0], rect.height + 2 * e[0]);
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    function frame(now) {
      if (W !== window.innerWidth || H !== window.innerHeight) {
        resize();
        measureQuiet();
      }
      draw((now - startTime) / 1000);
      rafId = requestAnimationFrame(frame);
    }

    function start() {
      cancelAnimationFrame(rafId);
      if (reduceMotion.matches) {
        draw(40);
      } else {
        rafId = requestAnimationFrame(frame);
      }
    }

    var scrollTick = false;
    window.addEventListener('scroll', function () {
      if (scrollTick) return;
      scrollTick = true;
      requestAnimationFrame(function () {
        scrollTick = false;
        measureQuiet();
        if (reduceMotion.matches) draw(40);
      });
    }, { passive: true });

    window.addEventListener('resize', function () {
      resize();
      measureQuiet();
      if (reduceMotion.matches) draw(40);
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        cancelAnimationFrame(rafId);
      } else if (!reduceMotion.matches) {
        startTime = performance.now();
        start();
      }
    });

    if (reduceMotion.addEventListener) {
      reduceMotion.addEventListener('change', start);
    }

    resize();
    measureQuiet();
    start();

    /* fallback: make sure quiet blocks are measured after fonts load */
    window.addEventListener('load', function () {
      measureQuiet();
      if (reduceMotion.matches) draw(40);
    });
  }

  /* ------------------------------------------------------------
     2. Hero social panel reveal
     ------------------------------------------------------------ */
  var socialPanel = document.getElementById('socialPanel');
  if (socialPanel) {
    requestAnimationFrame(function () {
      setTimeout(function () { socialPanel.classList.add('is-visible'); }, 550);
    });
  }

  /* ------------------------------------------------------------
     3. Rotating role text in the hero meta line
     ------------------------------------------------------------ */
  var roleEl = document.getElementById('hero-role-type');
  if (roleEl && !reduceMotion.matches) {
    var ROLES = ['AI/ML Engineer', 'Agentic AI', 'LLM Engineer', 'Machine Learning'];
    var roleIndex = 0;
    var charIndex = ROLES[0].length;
    var deleting = false;

    var tickRole = function () {
      var word = ROLES[roleIndex];
      if (deleting) {
        charIndex--;
      } else {
        charIndex++;
      }
      roleEl.textContent = word.slice(0, charIndex);

      var delay = deleting ? 45 : 85;
      if (!deleting && charIndex === word.length) {
        deleting = true;
        delay = 1800;
      } else if (deleting && charIndex === 0) {
        deleting = false;
        roleIndex = (roleIndex + 1) % ROLES.length;
        delay = 350;
      }
      setTimeout(tickRole, delay);
    };
    setTimeout(tickRole, 1800);
  }

  /* ------------------------------------------------------------
     4. Mobile menu
     ------------------------------------------------------------ */
  var menuBtn = document.getElementById('menuBtn');
  var nav = document.getElementById('sidebar-nav');
  if (menuBtn && nav) {
    var closeMenu = function () {
      nav.classList.remove('Sidebar-module__WZVnLW__open');
      menuBtn.setAttribute('aria-expanded', 'false');
    };
    menuBtn.addEventListener('click', function () {
      var open = nav.classList.toggle('Sidebar-module__WZVnLW__open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a')) closeMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMenu();
    });
  }

  /* ------------------------------------------------------------
     5. Scroll spy for the sidebar nav
     ------------------------------------------------------------ */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.Sidebar-module__WZVnLW__navLink'));
  if (navLinks.length && 'IntersectionObserver' in window) {
    var linkFor = {};
    navLinks.forEach(function (a) {
      var id = (a.getAttribute('href') || '').slice(1);
      if (id) linkFor[id] = a;
    });
    var capy = document.querySelector('.capy-sleep');
    var capyTimer = null;
    function capyJump() {
      if (!capy) return;
      capy.classList.remove('capy-jump');
      void capy.offsetWidth;
      capy.classList.add('capy-jump');
      clearTimeout(capyTimer);
      capyTimer = setTimeout(function () { capy.classList.remove('capy-jump'); }, 700);
    }
    var lastSpyId = null;
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.remove('Sidebar-module__WZVnLW__active'); });
        var active = linkFor[entry.target.id];
        if (active) active.classList.add('Sidebar-module__WZVnLW__active');
        if (entry.target.id !== lastSpyId) {
          lastSpyId = entry.target.id;
          capyJump();
        }
      });
    }, { rootMargin: '-40% 0px -55% 0px', threshold: 0 });

    ['experience', 'projects', 'programming', 'education', 'about', 'contact'].forEach(function (id) {
      var section = document.getElementById(id);
      if (section) spy.observe(section);
    });

    /* clear the active state when the hero is in view */
    var homeSection = document.getElementById('home');
    if (homeSection) {
      var homeSpy = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            navLinks.forEach(function (a) { a.classList.remove('Sidebar-module__WZVnLW__active'); });
            if (lastSpyId !== null) {
              lastSpyId = null;
              capyJump();
            }
          }
        });
      }, { rootMargin: '-30% 0px -60% 0px', threshold: 0 });
      homeSpy.observe(homeSection);
    }
  }

  /* ------------------------------------------------------------
     6. Projects: data + card renderer
        Edit PROJECTS to change the Projects section.
        A card button is rendered only when its URL is set.
     ------------------------------------------------------------ */
  var PROJECTS = [
    {
      id: 'kavach-ai',
      title: 'KAVACH AI',
      tagline: 'Air-Gapped Agentic AI Workbench for sensitive industrial environments',
      badge: 'Flagship \u00b7 Smart India Hackathon 2026 (Team Farebi, SIH-36)',
      featured: true,
      github: 'https://github.com/amrita2008/kavach-ai',
      live: '',
      stack: ['Python', 'FastAPI', 'LangGraph', 'React', 'TypeScript', 'Ollama', 'Qwen 2.5', 'ChromaDB', 'Tesseract OCR', 'VLM', 'Docker'],
      points: [
        'Engineered a 100% air-gapped, multimodal agentic workbench using LangGraph, FastAPI, and locally hosted Qwen 2.5 models, achieving sub-2-second inference latency with zero external data egress.',
        'Built a multimodal RAG pipeline over 10,000+ pages of SOPs and P&ID diagrams, reaching 94% top-5 retrieval accuracy and 3x faster extraction through ChromaDB, OCR and VLM-based document inspection.',
        'Implemented an Orchestrator\u2013Planner\u2013Verifier agentic loop with Docker-sandboxed code execution, reducing workflow hallucination rates by 35% across 50+ mission-critical operations.',
        'Added self-verification, human-approval gates, DOCX/XLSX report generation, and a network sovereignty monitor to prove nothing leaves the machine.'
      ],
      flow: ['Input', 'Orchestrator', 'Agents', 'RAG/Tools', 'Verification', 'Approval', 'Output']
    },
    {
      id: 'inwake',
      title: 'InWAKE',
      tagline: 'Secure runtime observability and autonomous debugging for LLM apps, agents, RAG pipelines and MCP tools. "Observe. Investigate. Control."',
      status: 'In Development',
      github: '',
      live: '',
      stack: ['Python 3.11', 'FastAPI', 'Pydantic', 'PostgreSQL', 'OpenTelemetry', 'LangGraph', 'MCP SDK', 'FAISS', 'React', 'TypeScript', 'Docker Compose', 'Pytest'],
      points: [
        'Designing end-to-end tracing across LLM calls, retrieval, agent handoffs and MCP tool execution, capturing latency, token usage, cost, retries and errors per span.',
        'Deterministic MCP security gateway: tool allowlists, JSON-schema argument validation, risk classification, human approval for high-risk calls and audit logging, with a core rule that an LLM can never override permissions.',
        'Specialized LangGraph investigation agents that diagnose RAG failures (retrieval vs context vs generation) and latency regressions, producing evidence-backed root-cause reports.',
        'Replay and evaluation workflow to verify that a proposed fix actually improves quality, latency and cost, with regression detection and sensitive-data redaction.'
      ],
      flow: []
    },
    {
      id: 'nexthire',
      title: 'NextHire',
      tagline: 'Enterprise-style ATS and technical hiring platform',
      github: 'https://github.com/amrita2008/NextHire',
      stack: ['Next.js', 'React', 'TypeScript', 'MongoDB', 'Prisma', 'Gemini', 'Docker'],
      points: [
        'AI resume screening with candidate suitability scoring, plus a Kanban hiring pipeline to track candidates stage by stage.',
        'Automated interviews with a built-in coding sandbox, structured scorecards and offer letter generation.',
        'Enterprise controls: role-based access control (RBAC), audit logs and hiring analytics.'
      ],
      flow: ['Next.js', 'API', 'Prisma', 'MongoDB', 'Gemini', 'Hiring Modules']
    },
    {
      id: 'paytrace',
      title: 'PayTrace',
      tagline: 'AI-assisted payment reconciliation and exception investigation',
      github: 'https://github.com/amrita2008/paytrace',
      stack: ['Python', 'FastAPI', 'Pydantic', 'React', 'TypeScript', 'Ollama', 'Vite'],
      points: [
        'Deterministic reconciliation engine stays the financial source of truth; AI never changes the ledger.',
        'AI investigation layer explains mismatches, gathers evidence, lists unresolved questions and recommends actions, running locally on Ollama.',
        'Strongly typed FastAPI + Pydantic backend with a React dashboard for reviewing exceptions.'
      ],
      flow: ['React', 'FastAPI', 'Reconciliation Engine', 'AI Investigation', 'Ollama']
    },
    {
      id: 'multimind',
      title: 'MultiMind',
      tagline: 'Autonomous multi-agent research assistant',
      github: 'https://github.com/amrita2008/MultiMind',
      stack: ['Python', 'LangGraph', 'Gemini', 'Tavily', 'Streamlit'],
      points: [
        'LangGraph multi-agent workflow: planner generates focused search queries from a single topic.',
        'Searches with Tavily, then validates sources and extracts page and PDF content before using it.',
        'Synthesizes a final cited research report, with every claim traceable to a source.'
      ],
      flow: ['Topic', 'Planner', 'Search', 'Validate/Extract', 'Synthesize']
    },
    {
      id: 'venturemind',
      title: 'VentureMind',
      tagline: 'AI-powered product intelligence platform that turns raw ideas into product blueprints',
      github: '',
      live: '',
      stack: ['Python', 'PyTorch', 'Hugging Face Transformers', 'Sentence Transformers', 'LangChain', 'ChromaDB/FAISS', 'PostgreSQL', 'Docker'],
      points: [
        'RAG pipeline: embeds the user\u2019s idea (BGE / MiniLM), retrieves relevant case studies and competitor knowledge via vector similarity search, and grounds the LLM output.',
        'Generates PRDs, feature roadmaps, competitor insights, MVP strategy and architecture recommendations from a single idea.',
        'Idea analysis engine using intent classification and entity extraction to detect domain, audience, business model and core requirements.'
      ],
      flow: []
    },
    {
      id: 'zuno',
      title: 'Zuno',
      tagline: 'AI-powered music intelligence platform',
      github: 'https://github.com/amrita2008/Zuno',
      live: '',
      stack: ['Python', 'Streamlit', 'ShazamIO', 'Spotify API', 'Sentence Transformers'],
      points: [
        'Song recognition via ShazamIO, enriched with Spotify metadata.',
        'Semantic recommendations using Sentence Transformer embeddings instead of simple genre matching.',
        'Multilingual lyric translation and listening intelligence insights.'
      ],
      flow: ['Streamlit', 'Recognition', 'Spotify', 'Embeddings', 'Intelligence']
    }
  ];

  var projectsGrid = document.getElementById('projects-grid');
  if (projectsGrid) {
    var esc = function (str) {
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    };

    var projectCard = function (p) {
      var html = '<article class="Card-module__b6YjYG__card ProjectCard-module__uQSOIq__card project-card' +
        (p.featured ? ' project-card--featured' : '') + '" data-bg-quiet>';

      html += '<div class="ProjectCard-module__uQSOIq__header">';
      if (p.badge) html += '<span class="project-badge project-badge--flagship">' + esc(p.badge) + '</span>';
      if (p.status) html += '<span class="project-badge project-badge--status">' + esc(p.status) + '</span>';
      html += '<h3 class="ProjectCard-module__uQSOIq__title">' + esc(p.title) + '</h3>';
      html += '</div>';

      html += '<p class="ProjectCard-module__uQSOIq__text project-tagline">' + esc(p.tagline) + '</p>';

      html += '<ul class="project-points">';
      p.points.forEach(function (pt) {
        html += '<li>' + esc(pt) + '</li>';
      });
      html += '</ul>';

      if (p.flow && p.flow.length) {
        html += '<div class="project-flow" aria-label="Pipeline">';
        p.flow.forEach(function (step, i) {
          if (i > 0) html += '<span class="project-flow-arrow" aria-hidden="true">\u2192</span>';
          html += '<span class="project-flow-step">' + esc(step) + '</span>';
        });
        html += '</div>';
      }

      html += '<div class="ProjectCard-module__uQSOIq__tags">';
      p.stack.forEach(function (t) {
        html += '<span class="Tag-module__1yBGQG__tag">' + esc(t) + '</span>';
      });
      html += '</div>';

      if (p.github || p.live) {
        html += '<div class="ProjectCard-module__uQSOIq__links">';
        if (p.live) {
          html += '<a href="' + esc(p.live) + '" class="Button-module__8RiFmG__button Button-module__8RiFmG__primary" aria-label="' + esc(p.title) + ' live demo" target="_blank" rel="noopener noreferrer"><span>Live Demo</span></a>';
        }
        if (p.github) {
          html += '<a href="' + esc(p.github) + '" class="Button-module__8RiFmG__button Button-module__8RiFmG__secondary" aria-label="' + esc(p.title) + ' source" target="_blank" rel="noopener noreferrer"><span>GitHub</span></a>';
        }
        html += '</div>';
      }

      html += '</article>';
      return html;
    };

    /* Change this number to show more or fewer projects by default */
    var INITIAL_VISIBLE = 3;
    var visible = PROJECTS.slice(0, INITIAL_VISIBLE);
    var hidden = PROJECTS.slice(INITIAL_VISIBLE);

    projectsGrid.innerHTML = visible.map(projectCard).join('');

    if (hidden.length) {
      projectsGrid.insertAdjacentHTML('afterend',
        '<div class="projects-more" id="projects-more" aria-hidden="true" inert>' +
          '<div class="projects-more__inner">' +
            '<div class="Projects-module__tl4Q0a__grid projects-more__grid">' +
              hidden.map(projectCard).join('') +
            '</div>' +
          '</div>' +
        '</div>' +
        '<button type="button" id="projects-toggle" class="Button-module__8RiFmG__button Button-module__8RiFmG__secondary projects-toggle" aria-expanded="false" aria-controls="projects-more">' +
          '<span class="projects-toggle__label">Show ' + hidden.length + ' more projects</span>' +
          '<span class="projects-toggle__chevron" aria-hidden="true">' +
            '<svg stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg"><polyline points="6 9 12 15 18 9"></polyline></svg>' +
          '</span>' +
        '</button>'
      );

      var moreWrap = document.getElementById('projects-more');
      var moreToggle = document.getElementById('projects-toggle');
      var moreLabel = moreToggle.querySelector('.projects-toggle__label');
      var moreCards = Array.prototype.slice.call(moreWrap.querySelectorAll('.project-card'));
      var collapseTimer = null;

      moreToggle.addEventListener('click', function () {
        var isOpen = moreToggle.getAttribute('aria-expanded') === 'true';
        clearTimeout(collapseTimer);

        if (!isOpen) {
          moreWrap.removeAttribute('inert');
          moreWrap.setAttribute('aria-hidden', 'false');
          moreWrap.classList.add('is-open');
          moreToggle.setAttribute('aria-expanded', 'true');
          moreLabel.textContent = 'Show less';
          /* Start from 0 and animate to the full content height */
          moreWrap.style.height = '0px';
          void moreWrap.offsetHeight;
          moreWrap.style.height = moreWrap.scrollHeight + 'px';
          collapseTimer = setTimeout(function () { moreWrap.style.height = 'auto'; }, motionOff ? 0 : 400);
          /* Arm the four cards so they fade and slide in with 0.1s stagger */
          moreCards.forEach(function (card, i) {
            card.style.setProperty('--ci', i);
            card.classList.remove('is-revealed');
            revealBlock(card, i * 100);
          });
        } else {
          moreWrap.classList.remove('is-open');
          moreToggle.setAttribute('aria-expanded', 'false');
          moreWrap.setAttribute('aria-hidden', 'true');
          moreWrap.setAttribute('inert', '');
          moreLabel.textContent = 'Show ' + hidden.length + ' more projects';
          /* Lock the current height, then animate down to 0 */
          moreWrap.style.height = moreWrap.scrollHeight + 'px';
          void moreWrap.offsetHeight;
          moreWrap.style.height = '0px';
          collapseTimer = setTimeout(function () {
            moreWrap.style.height = '';
            moreCards.forEach(function (card) { card.classList.remove('is-revealed'); });
          }, motionOff ? 0 : 400);
          var projectsSection = document.getElementById('projects');
          if (projectsSection) {
            projectsSection.scrollIntoView({ behavior: motionOff ? 'auto' : 'smooth', block: 'start' });
          }
        }
      });
    }

    revealProjectCards();
  }

  /* ------------------------------------------------------------
     7. Contact form: counter, validation, copy email, mailto submit
     ------------------------------------------------------------ */
  var form = document.getElementById('contactForm');
  if (form) {
    var nameInput = document.getElementById('cf-name');
    var emailInput = document.getElementById('cf-email');
    var messageInput = document.getElementById('cf-message');
    var counter = document.getElementById('cf-count');
    var resultEl = document.getElementById('cf-result');
    var honeypot = form.querySelector('input[name="website"]');
    var CONTACT_EMAIL = 'amritavaish16@gmail.com';

    var setError = function (input, text) {
      var err = form.querySelector('[data-error-for="' + input.id + '"]');
      if (!err) return;
      if (text) {
        err.textContent = text;
        err.hidden = false;
        input.setAttribute('aria-invalid', 'true');
      } else {
        err.textContent = '';
        err.hidden = true;
        input.removeAttribute('aria-invalid');
      }
    };

    var updateCount = function () {
      if (counter) counter.textContent = String(messageInput.value.length);
    };

    nameInput.addEventListener('input', function () { setError(nameInput, ''); });
    emailInput.addEventListener('input', function () { setError(emailInput, ''); });
    messageInput.addEventListener('input', function () {
      setError(messageInput, '');
      updateCount();
    });
    updateCount();

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (honeypot && honeypot.value) return;

      var name = nameInput.value.trim();
      var email = emailInput.value.trim();
      var message = messageInput.value.trim();
      var ok = true;

      if (!name) {
        setError(nameInput, 'Please enter your name.');
        ok = false;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setError(emailInput, 'Please enter a valid email address.');
        ok = false;
      }
      if (!message) {
        setError(messageInput, 'Please write a short message.');
        ok = false;
      } else if (message.length > 2000) {
        setError(messageInput, 'Please keep the message under 2000 characters.');
        ok = false;
      }

      if (!ok) {
        resultEl.className = 'Contact-module__DIbnYa__resultText';
        resultEl.textContent = '';
        return;
      }

      var subject = encodeURIComponent('Portfolio contact from ' + name);
      var body = encodeURIComponent(message + '\n\n— ' + name + '\n' + email);
      window.location.href = 'mailto:' + CONTACT_EMAIL + '?subject=' + subject + '&body=' + body;

      resultEl.className = 'Contact-module__DIbnYa__resultText Contact-module__DIbnYa__success';
      resultEl.textContent = 'Opening your email app to send this message to ' + CONTACT_EMAIL + '.';
    });

    var copyBtn = document.getElementById('copyEmail');
    var copyStatus = document.getElementById('copyStatus');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var email = copyBtn.getAttribute('data-email') || CONTACT_EMAIL;
        var done = function () {
          if (copyStatus) copyStatus.textContent = 'Email copied';
          copyBtn.setAttribute('aria-label', 'Email copied');
          setTimeout(function () {
            if (copyStatus) copyStatus.textContent = '';
            copyBtn.setAttribute('aria-label', 'Copy email');
          }, 2000);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(email).then(done, done);
        } else {
          done();
        }
      });
    }
  }

  initReveals();
  initScrollUi();
})();
