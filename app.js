/* ===== app.js ===== */
'use strict';

/* ============================================================
   1. CIRCUIT BOARD BACKGROUND (Three.js)
   ============================================================ */
(function initCircuitBoard() {
    const canvas = document.getElementById('hero-canvas');
    if (!canvas || typeof THREE === 'undefined') return;

    const W = window.innerWidth, H = window.innerHeight;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, W / H, 0.1, 1000);
    camera.position.z = 90;

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

    /* ---- Build a grid of PCB nodes ---- */
    const COLS = 16, ROWS = 10;
    const SPREAD_X = 180, SPREAD_Y = 110;

    // Nodes
    const nodeGeo = new THREE.CircleGeometry(0.6, 8);
    const nodeMat = new THREE.MeshBasicMaterial({ color: 0x00ff41 });
    const nodes = [];
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const x = -SPREAD_X / 2 + (c / (COLS - 1)) * SPREAD_X + (Math.random() - 0.5) * 8;
            const y = -SPREAD_Y / 2 + (r / (ROWS - 1)) * SPREAD_Y + (Math.random() - 0.5) * 6;
            const mesh = new THREE.Mesh(nodeGeo, nodeMat.clone());
            mesh.position.set(x, y, 0);
            mesh.material.opacity = 0.25 + Math.random() * 0.35;
            mesh.material.transparent = true;
            scene.add(mesh);
            nodes.push({ mesh, x, y, row: r, col: c });
        }
    }

    /* ---- Connect nearby nodes with traces ---- */
    const traces = [];
    const traceMat = new THREE.LineBasicMaterial({ color: 0x00ff41, transparent: true, opacity: 0.12 });

    for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        // Connect right
        if (a.col < COLS - 1) {
            const b = nodes[i + 1];
            if (Math.random() > 0.25) {
                const g = new THREE.BufferGeometry().setFromPoints([
                    new THREE.Vector3(a.x, a.y, 0),
                    new THREE.Vector3(b.x, b.y, 0),
                ]);
                const line = new THREE.Line(g, traceMat.clone());
                scene.add(line);
                traces.push({ line, a, b, len: Math.abs(b.x - a.x) });
            }
        }
        // Connect down
        if (a.row < ROWS - 1) {
            const b = nodes[i + COLS];
            if (Math.random() > 0.4) {
                const g = new THREE.BufferGeometry().setFromPoints([
                    new THREE.Vector3(a.x, a.y, 0),
                    new THREE.Vector3(b.x, b.y, 0),
                ]);
                const line = new THREE.Line(g, traceMat.clone());
                scene.add(line);
                traces.push({ line, a, b, len: Math.abs(b.y - a.y) });
            }
        }
    }

    /* ---- Signal pulse spheres ---- */
    const pulseGeo = new THREE.SphereGeometry(1.2, 8, 8);
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0x00ff41, transparent: true, opacity: 0.0 });
    const PULSE_COUNT = 18;
    const pulses = [];
    for (let i = 0; i < PULSE_COUNT; i++) {
        const mesh = new THREE.Mesh(pulseGeo, pulseMat.clone());
        const trace = traces[Math.floor(Math.random() * traces.length)];
        pulses.push({ mesh, trace, t: Math.random(), speed: 0.004 + Math.random() * 0.008 });
        scene.add(mesh);
    }

    /* ---- Small outer-space particles ---- */
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(400 * 3);
    for (let i = 0; i < 400; i++) {
        starPos[i * 3] = (Math.random() - 0.5) * 320;
        starPos[i * 3 + 1] = (Math.random() - 0.5) * 200;
        starPos[i * 3 + 2] = (Math.random() - 0.5) * 80 - 20;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0x80ffaa, size: 0.3, transparent: true, opacity: 0.25 });
    scene.add(new THREE.Points(starGeo, starMat));

    /* ---- Mouse parallax ---- */
    let mouseX = 0, mouseY = 0;
    document.addEventListener('mousemove', (e) => {
        mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
        mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    });

    /* ---- Animate ---- */
    let animId, frame = 0;
    function animate() {
        animId = requestAnimationFrame(animate);
        frame++;

        // Slowly drift the circuit board
        scene.rotation.z = Math.sin(frame * 0.001) * 0.04;
        camera.position.x += (mouseX * 4 - camera.position.x) * 0.03;
        camera.position.y += (-mouseY * 2.5 - camera.position.y) * 0.03;

        // Pulse signals along traces
        pulses.forEach(p => {
            p.t += p.speed;
            if (p.t > 1) {
                p.t = 0;
                p.trace = traces[Math.floor(Math.random() * traces.length)];
            }
            const { a, b } = p.trace;
            p.mesh.position.set(
                a.x + (b.x - a.x) * p.t,
                a.y + (b.y - a.y) * p.t,
                1,
            );
            // Fade in/out
            const fade = Math.sin(p.t * Math.PI);
            p.mesh.material.opacity = fade * 0.85;
            p.mesh.scale.setScalar(0.4 + fade * 0.8);
        });

        // Flicker nodes gently
        if (frame % 4 === 0) {
            nodes.forEach(n => {
                if (Math.random() > 0.97) {
                    n.mesh.material.opacity = 0.15 + Math.random() * 0.7;
                }
            });
        }

        renderer.render(scene, camera);
    }
    animate();

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    const heroSection = document.getElementById('hero');
    new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) { if (!animId) animate(); }
        else { cancelAnimationFrame(animId); animId = null; }
    }, { threshold: 0 }).observe(heroSection);
})();


/* ============================================================
   2. NAVBAR
   ============================================================ */
const navbar = document.getElementById('navbar');
const hamburger = document.getElementById('hamburger');
const navLinks = document.getElementById('nav-links');

window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 50);
    updateActiveNav();
});

hamburger.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('open');
    hamburger.setAttribute('aria-expanded', String(isOpen));
    hamburger.querySelectorAll('span')[0].style.transform = isOpen ? 'rotate(45deg) translate(5px, 5px)' : '';
    hamburger.querySelectorAll('span')[1].style.opacity = isOpen ? '0' : '';
    hamburger.querySelectorAll('span')[2].style.transform = isOpen ? 'rotate(-45deg) translate(5px, -5px)' : '';
});

navLinks.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => {
        navLinks.classList.remove('open');
        hamburger.querySelectorAll('span').forEach(s => { s.style.transform = ''; s.style.opacity = ''; });
        hamburger.setAttribute('aria-expanded', 'false');
    });
});

function updateActiveNav() {
    const sections = document.querySelectorAll('section[id]');
    let current = '';
    sections.forEach(sec => {
        if (window.scrollY >= sec.offsetTop - 120) current = sec.id;
    });
    navLinks.querySelectorAll('.nav-link').forEach(link => {
        link.classList.toggle('active-link', link.getAttribute('href') === `#${current}`);
    });
}


/* ============================================================
   3. TYPEWRITER EFFECT
   ============================================================ */
(function typewriter() {
    const el = document.getElementById('typewriter');
    if (!el) return;
    const texts = [
        'Embedded Systems Dev 🔧',
        'IoT Engineer 🌐',
        'PCB Designer ⚙️',
        'Automotive Tech Enthusiast 🚗',
        'Edge AI Explorer 🤖',
        'B.Tech ECE Student 🎓',
    ];
    let textIndex = 0, charIndex = 0, deleting = false;

    function type() {
        const current = texts[textIndex];
        if (!deleting) {
            el.textContent = current.substring(0, ++charIndex);
            if (charIndex === current.length) {
                deleting = true;
                setTimeout(type, 2200);
                return;
            }
        } else {
            el.textContent = current.substring(0, --charIndex);
            if (charIndex === 0) {
                deleting = false;
                textIndex = (textIndex + 1) % texts.length;
            }
        }
        setTimeout(type, deleting ? 55 : 90);
    }
    setTimeout(type, 1000);
})();


/* ============================================================
   4. COUNTER ANIMATION (Hero Stats)
   ============================================================ */
function animateCounters() {
    document.querySelectorAll('.stat-number').forEach(el => {
        const target = parseInt(el.dataset.target, 10);
        let current = 0;
        const step = target / 50;
        const timer = setInterval(() => {
            current += step;
            if (current >= target) {
                el.textContent = target + '+';
                clearInterval(timer);
            } else {
                el.textContent = Math.floor(current);
            }
        }, 30);
    });
}

// Trigger counters when hero is in view
const heroSection = document.getElementById('hero');
let countersRun = false;
new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting && !countersRun) {
        countersRun = true;
        setTimeout(animateCounters, 800);
    }
}, { threshold: 0.5 }).observe(heroSection);


/* ============================================================
   5. SCROLL REVEAL
   ============================================================ */
const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            revealObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

function initReveal() {
    const targets = [
        ...document.querySelectorAll('.about-content, .about-image-wrap'),
        ...document.querySelectorAll('.section-header'),
        ...document.querySelectorAll('.ach-card'),
        ...document.querySelectorAll('.cert-card'),
        ...document.querySelectorAll('.edu-card'),
        ...document.querySelectorAll('.contact-card, .contact-form'),
    ];
    targets.forEach(el => {
        el.classList.add('reveal');
        revealObserver.observe(el);
    });
}
initReveal();


/* ============================================================
   6. SKILLS — Tab Filter + Bar Animation
   ============================================================ */
const skillTabs = document.querySelectorAll('.skill-tab');
const skillCards = document.querySelectorAll('.skill-card');
let skillBarsAnimated = false;

function animateSkillBars() {
    if (skillBarsAnimated) return;
    skillBarsAnimated = true;
    document.querySelectorAll('.skill-bar').forEach(bar => {
        const w = bar.dataset.w;
        setTimeout(() => { bar.style.width = w + '%'; }, 150);
    });
}

skillTabs.forEach(tab => {
    tab.addEventListener('click', () => {
        skillTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        const activeTab = tab.dataset.tab;
        skillCards.forEach(card => {
            const categories = card.dataset.category || '';
            if (activeTab === 'all' || categories.includes(activeTab)) {
                card.classList.remove('hidden');
            } else {
                card.classList.add('hidden');
            }
        });
    });
});

const skillsSection = document.getElementById('skills');
new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) animateSkillBars();
}, { threshold: 0.3 }).observe(skillsSection);


/* ============================================================
   7. PROJECT CARDS — Filter
   ============================================================ */
const filterBtns = document.querySelectorAll('.filter-btn');
const projectCards = document.querySelectorAll('.project-card');

filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const filter = btn.dataset.filter;
        projectCards.forEach(card => {
            const match = filter === 'all' || card.dataset.filter === filter;
            card.classList.toggle('hidden', !match);
        });
    });
});


/* ============================================================
   8. TIMELINE ANIMATION
   ============================================================ */
const timelineItems = document.querySelectorAll('.timeline-item');
const timelineObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
        if (entry.isIntersecting) {
            setTimeout(() => entry.target.classList.add('animate'), i * 150);
            timelineObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.2 });
timelineItems.forEach(item => timelineObserver.observe(item));


/* ============================================================
   9. ABOUT IMAGE — 3D Tilt
   ============================================================ */
(function aboutTilt() {
    const wrapper = document.getElementById('about-image-3d');
    const inner = wrapper && wrapper.querySelector('.about-img-container');
    if (!wrapper || !inner) return;

    wrapper.addEventListener('mousemove', (e) => {
        const rect = wrapper.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        inner.style.transform = `rotateY(${x * 18}deg) rotateX(${-y * 18}deg) scale(1.02)`;
    });

    wrapper.addEventListener('mouseleave', () => {
        inner.style.transform = '';
    });
})();


/* ============================================================
   10. CONTACT FORM
   ============================================================ */
const contactForm = document.getElementById('contact-form');
const formNote = document.getElementById('form-note');

if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
        e.preventDefault();

        const name = document.getElementById('contact-name').value.trim();
        const email = document.getElementById('contact-email').value.trim();
        const message = document.getElementById('contact-message').value.trim();

        if (!name || !email || !message) {
            formNote.textContent = '⚠️ Please fill in all required fields.';
            formNote.style.color = '#ef4444';
            return;
        }

        const submitBtn = document.getElementById('contact-submit');
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>Sending...</span><i class="fa-solid fa-spinner fa-spin"></i>';

        setTimeout(() => {
            formNote.textContent = '✅ Message sent! I\'ll get back to you soon.';
            formNote.style.color = '#10b981';
            contactForm.reset();
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<span>Send Message</span><i class="fa-solid fa-paper-plane"></i>';
        }, 1600);
    });
}


/* ============================================================
   11. SMOOTH SCROLL FOR ALL ANCHOR LINKS
   ============================================================ */
document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', (e) => {
        const target = document.querySelector(link.getAttribute('href'));
        if (!target) return;
        e.preventDefault();
        const offset = 80;
        window.scrollTo({ top: target.offsetTop - offset, behavior: 'smooth' });
    });
});


/* ============================================================
   12. PROFILE IMAGE FALLBACK (if profile.png missing)
   ============================================================ */
(function profileFallback() {
    const img = document.getElementById('profile-img');
    if (!img) return;
    img.addEventListener('error', () => {
        // Generate an SVG avatar as fallback
        const svg = `data:image/svg+xml,${encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" width="400" height="533" viewBox="0 0 400 533">
        <defs>
          <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:#0d1526"/>
            <stop offset="100%" style="stop-color:#1a1040"/>
          </linearGradient>
          <linearGradient id="body" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:#6c63ff"/>
            <stop offset="100%" style="stop-color:#00d4aa"/>
          </linearGradient>
        </defs>
        <rect width="400" height="533" fill="url(#bg)"/>
        <!-- circuit lines -->
        <line x1="0" y1="100" x2="400" y2="100" stroke="#6c63ff" stroke-width="0.5" opacity="0.2"/>
        <line x1="0" y1="200" x2="400" y2="200" stroke="#00d4aa" stroke-width="0.5" opacity="0.15"/>
        <line x1="100" y1="0" x2="100" y2="533" stroke="#6c63ff" stroke-width="0.5" opacity="0.15"/>
        <line x1="300" y1="0" x2="300" y2="533" stroke="#00d4aa" stroke-width="0.5" opacity="0.15"/>
        <!-- avatar circle -->
        <circle cx="200" cy="185" r="85" fill="url(#body)" opacity="0.9"/>
        <circle cx="200" cy="185" r="68" fill="#0d1526"/>
        <circle cx="200" cy="175" r="42" fill="url(#body)" opacity="0.85"/>
        <!-- body -->
        <ellipse cx="200" cy="420" rx="110" ry="90" fill="url(#body)" opacity="0.7"/>
        <!-- text -->
        <text x="200" y="500" font-family="Space Grotesk, sans-serif" font-size="16" fill="#94a3b8" text-anchor="middle" font-weight="600">Sahith Kumar</text>
        <text x="200" y="520" font-family="Space Grotesk, sans-serif" font-size="12" fill="#6c63ff" text-anchor="middle">B.Tech CSE</text>
      </svg>
    `)}`;
        img.src = svg;
    });
})();


/* ============================================================
   13. PAGE LOAD PROGRESS BAR
   ============================================================ */
(function progressBar() {
    const bar = document.createElement('div');
    bar.style.cssText = `
    position: fixed; top: 0; left: 0; height: 3px; width: 0%;
    background: linear-gradient(90deg, #6c63ff, #00d4aa);
    z-index: 9999; transition: width 0.3s ease; border-radius: 0 2px 2px 0;
  `;
    document.body.appendChild(bar);

    window.addEventListener('scroll', () => {
        const scrolled = (window.scrollY / (document.documentElement.scrollHeight - window.innerHeight)) * 100;
        bar.style.width = Math.min(scrolled, 100) + '%';
    });
})();


/* ============================================================
   14. CURSOR GLOW EFFECT (Desktop)
   ============================================================ */
(function cursorGlow() {
    if (window.matchMedia('(pointer: coarse)').matches) return; // skip on touch

    const glow = document.createElement('div');
    glow.style.cssText = `
    position: fixed; pointer-events: none; z-index: 9998;
    width: 300px; height: 300px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(108,99,255,0.07) 0%, transparent 70%);
    transform: translate(-50%, -50%);
    transition: left 0.12s ease, top 0.12s ease;
    left: -400px; top: -400px;
  `;
    document.body.appendChild(glow);

    document.addEventListener('mousemove', (e) => {
        glow.style.left = e.clientX + 'px';
        glow.style.top = e.clientY + 'px';
    });
})();
