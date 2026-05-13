// main.js

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const clearScreen = document.getElementById('clear-screen');
const hud = document.getElementById('hud');
const scoreEl = document.getElementById('score');
const stageEl = document.getElementById('stage');
const livesEl = document.getElementById('lives');
const bombsEl = document.getElementById('bombs');
const bossHealthContainer = document.getElementById('boss-health-container');
const bossHealthBar = document.getElementById('boss-health-bar');
const finalScoreEl = document.getElementById('final-score');
const clearScoreEl = document.getElementById('clear-score');
const bossNameEl = document.getElementById('boss-name');

// Game State
let gameState = 'START'; // START, PLAYING, BOSSFIGHT, GAMEOVER, CLEAR
let score = 0;
let lives = 3;
let bombs = 3;
let stage = 1;
const MAX_STAGE = 10;
let lastTime = 0;
let stageTimer = 0;
const STAGE_DURATION = 20000; // 20 seconds of enemies before boss

// Entities
let player;
let bullets = [];
let enemies = [];
let particles = [];
let boss = null;
let stars = [];

// Input Handling
const keys = {
    ArrowUp: false,
    ArrowDown: false,
    ArrowLeft: false,
    ArrowRight: false,
    Space: false,
    KeyZ: false
};

window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyZ') keys.KeyZ = true;
    if (e.code === 'Space') keys.Space = true;
    if (e.code === 'ArrowUp') keys.ArrowUp = true;
    if (e.code === 'ArrowDown') keys.ArrowDown = true;
    if (e.code === 'ArrowLeft') keys.ArrowLeft = true;
    if (e.code === 'ArrowRight') keys.ArrowRight = true;
});

window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
        keys.Space = false;
        if (gameState === 'START' || gameState === 'GAMEOVER' || gameState === 'CLEAR') {
            startGame();
        }
    }
    if (e.code === 'ArrowUp') keys.ArrowUp = false;
    if (e.code === 'ArrowDown') keys.ArrowDown = false;
    if (e.code === 'ArrowLeft') keys.ArrowLeft = false;
    if (e.code === 'ArrowRight') keys.ArrowRight = false;
    if (e.code === 'KeyZ') keys.KeyZ = false;
});

// Retro Pixel Art Data
const SPRITES = {
    player: [
        "  #  ",
        " ### ",
        " # # ",
        "#####",
        " ### ",
        " # # "
    ],
    enemy1: [
        "#   #",
        " ### ",
        "#####",
        " ### ",
        "  #  "
    ],
    enemy2: [
        " ### ",
        "#####",
        "# # #",
        " ### ",
        "  #  "
    ],
    boss: [
        "   ###   ",
        " ####### ",
        " ####### ",
        "#########",
        " ##   ## ",
        " ####### ",
        "   ###   "
    ]
};

function drawPixelArt(ctx, art, x, y, size, color) {
    ctx.fillStyle = color;
    for (let r = 0; r < art.length; r++) {
        for (let c = 0; c < art[r].length; c++) {
            if (art[r][c] === '#') {
                ctx.fillRect(x + c * size, y + r * size, size, size);
            }
        }
    }
}

// Background Effect (Scrolling Stars/Ocean)
function initStars() {
    stars = [];
    for(let i=0; i<100; i++) {
        stars.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: Math.random() * 2 + 1,
            speed: Math.random() * 3 + 1
        });
    }
}

function updateStars() {
    stars.forEach(star => {
        star.y += star.speed;
        if(star.y > canvas.height) {
            star.y = 0;
            star.x = Math.random() * canvas.width;
        }
    });
}

function drawStars() {
    ctx.fillStyle = '#4488ff';
    stars.forEach(star => {
        ctx.globalAlpha = star.speed / 5;
        ctx.fillRect(star.x, star.y, star.size, star.size);
    });
    ctx.globalAlpha = 1.0;
}

// Classes
class Player {
    constructor() {
        this.pixelSize = 6;
        this.width = 5 * this.pixelSize;
        this.height = 6 * this.pixelSize;
        this.x = canvas.width / 2 - this.width / 2;
        this.y = canvas.height - 100;
        this.speed = 350;
        this.color = '#00ffff';
        this.lastShot = 0;
        this.lastBomb = 0;
        this.shootDelay = 150;
        this.invincible = 0;
    }

    update(dt) {
        if (keys.ArrowUp) this.y -= this.speed * dt;
        if (keys.ArrowDown) this.y += this.speed * dt;
        if (keys.ArrowLeft) this.x -= this.speed * dt;
        if (keys.ArrowRight) this.x += this.speed * dt;

        if (this.x < 0) this.x = 0;
        if (this.x + this.width > canvas.width) this.x = canvas.width - this.width;
        if (this.y < 0) this.y = 0;
        if (this.y + this.height > canvas.height) this.y = canvas.height - this.height;

        if (keys.Space && Date.now() - this.lastShot > this.shootDelay) {
            this.shoot();
        }

        if (keys.KeyZ && bombs > 0 && Date.now() - this.lastBomb > 1000) {
            this.useBomb();
        }

        if (this.invincible > 0) this.invincible -= dt * 1000;
    }

    useBomb() {
        bombs--;
        this.lastBomb = Date.now();
        updateHUD();
        
        createExplosion(canvas.width/2, canvas.height/2, 100, '#ffbb00');
        createExplosion(canvas.width/2, canvas.height/2, 100, '#ffffff');

        bullets = bullets.filter(b => !b.isEnemy);

        enemies.forEach(e => {
            e.takeDamage(10); 
        });

        if (boss && boss.active) {
            boss.takeDamage(30);
        }
        
        this.invincible = 2000;
    }

    shoot() {
        bullets.push(new Bullet(this.x + this.width/2 - 2, this.y, -600, false, '#ffff00'));
        this.lastShot = Date.now();
    }

    draw() {
        if (this.invincible > 0 && Math.floor(Date.now() / 100) % 2 === 0) return;
        drawPixelArt(ctx, SPRITES.player, this.x, this.y, this.pixelSize, this.color);
    }

    hit() {
        if (this.invincible > 0) return;
        lives--;
        createExplosion(this.x + this.width/2, this.y + this.height/2, 50, this.color);
        updateHUD();
        if (lives <= 0) {
            gameState = 'GAMEOVER';
            gameOverScreen.classList.remove('hidden');
            hud.classList.add('hidden');
            finalScoreEl.innerText = score;
        } else {
            this.invincible = 2000;
        }
    }
}

class Bullet {
    constructor(x, y, vy, isEnemy, color) {
        this.x = x;
        this.y = y;
        this.width = 4;
        this.height = 12;
        this.vy = vy;
        this.vx = 0;
        this.isEnemy = isEnemy;
        this.color = color;
        this.active = true;
    }
    update(dt) {
        this.y += this.vy * dt;
        this.x += this.vx * dt;
        if (this.y < -50 || this.y > canvas.height + 50 || this.x < -50 || this.x > canvas.width + 50) {
            this.active = false;
        }
    }
    draw() {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
    }
}

class Enemy {
    constructor(x, y, type) {
        this.pixelSize = 6;
        this.width = 5 * this.pixelSize;
        this.height = 5 * this.pixelSize;
        this.x = x;
        this.y = y;
        this.type = type;
        this.color = type === 1 ? '#ff00ff' : '#ff8800';
        this.hp = type === 1 ? 2 : 4;
        this.hp += Math.floor(stage / 2);
        this.active = true;
        this.vy = (type === 1 ? 150 : 100) + stage * 10;
        this.vx = type === 2 ? (Math.random() > 0.5 ? 60 : -60) : 0;
        
        this.lastShot = Date.now() + Math.random() * 1000;
        this.shootDelay = Math.max(800, (type === 1 ? 2500 : 2000) - stage * 150);
    }

    update(dt) {
        this.y += this.vy * dt;
        this.x += this.vx * dt;

        if (this.type === 2) {
            if (this.x < 0 || this.x + this.width > canvas.width) this.vx *= -1;
        }

        if (this.y > canvas.height) this.active = false;

        if (Date.now() - this.lastShot > this.shootDelay && this.y > 0 && this.y < canvas.height - 200) {
            this.shoot();
        }
    }

    shoot() {
        let vy = 250 + stage * 20;
        bullets.push(new Bullet(this.x + this.width/2 - 2, this.y + this.height, vy, true, '#ff0000'));
        this.lastShot = Date.now();
    }

    draw() {
        const sprite = this.type === 1 ? SPRITES.enemy1 : SPRITES.enemy2;
        drawPixelArt(ctx, sprite, this.x, this.y, this.pixelSize, this.color);
    }

    takeDamage(amount) {
        this.hp -= amount;
        if (this.hp <= 0 && this.active) {
            this.active = false;
            createExplosion(this.x + this.width/2, this.y + this.height/2, 20, this.color);
            score += this.type === 1 ? 100 : 250;
            updateHUD();
        }
    }

    hit() {
        this.takeDamage(1);
    }
}

class Boss {
    constructor(stage) {
        this.stage = stage;
        this.pixelSize = 10;
        this.sprite = SPRITES.boss;
        this.width = this.sprite[0].length * this.pixelSize;
        this.height = this.sprite.length * this.pixelSize;
        this.x = canvas.width / 2 - this.width / 2;
        this.y = -this.height - 50;
        this.color = '#ff3333';
        this.maxHp = Math.floor((50 + stage * 50) / 3);
        this.hp = this.maxHp;
        this.active = true;
        this.vx = 100 + stage * 15;
        this.vy = 50;
        this.phase = 0; 
        this.lastShot = Date.now();
        this.shootDelay = Math.max(300, 1200 - stage * 80);
        this.angle = 0;
    }

    update(dt) {
        if (this.phase === 0) {
            this.y += this.vy * dt;
            if (this.y >= 50) {
                this.y = 50;
                this.phase = 1;
            }
        } else {
            this.x += this.vx * dt;
            if (this.x <= 0 || this.x + this.width >= canvas.width) {
                this.vx *= -1;
            }
            if (Date.now() - this.lastShot > this.shootDelay) {
                this.shoot();
            }
        }
        
        bossHealthBar.style.width = Math.max(0, (this.hp / this.maxHp) * 100) + '%';
    }

    shoot() {
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height;

        if (this.stage % 3 === 1) { // Spread
            for (let i = -1; i <= 1; i++) {
                let b = new Bullet(cx - 2, cy, 300, true, '#ff55ff');
                b.vx = i * 150;
                bullets.push(b);
            }
        } else if (this.stage % 3 === 2) { // Spiral
            this.angle += 0.4;
            let vx = Math.cos(this.angle) * 200;
            let vy = Math.sin(this.angle) * 100 + 150;
            let b = new Bullet(cx - 2, cy, Math.abs(vy), true, '#ffff00');
            b.vx = vx;
            bullets.push(b);
        } else { // Focused fast shots
            for (let i = -1; i <= 1; i+=2) {
                let b = new Bullet(cx - 2 + i*20, cy, 450, true, '#ffffff');
                bullets.push(b);
            }
        }
        this.lastShot = Date.now();
    }

    draw() {
        drawPixelArt(ctx, this.sprite, this.x, this.y, this.pixelSize, this.color);
    }

    takeDamage(amount) {
        this.hp -= amount;
        if (this.hp <= 0 && this.active) {
            this.active = false;
            createExplosion(this.x + this.width/2, this.y + this.height/2, 100, '#ffffff');
            score += this.stage * 1000;
            updateHUD();
            bossDefeated();
        }
    }

    hit() {
        this.takeDamage(1);
    }
}

class Particle {
    constructor(x, y, color, speed) {
        this.x = x;
        this.y = y;
        this.color = color;
        const angle = Math.random() * Math.PI * 2;
        const vel = Math.random() * speed;
        this.vx = Math.cos(angle) * vel;
        this.vy = Math.sin(angle) * vel;
        this.life = 1.0;
        this.decay = Math.random() * 0.03 + 0.02;
        this.size = Math.random() * 4 + 2;
    }
    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.life -= this.decay;
    }
    draw() {
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.globalAlpha = 1.0;
    }
}

function createExplosion(x, y, count, color) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, color, 200));
        particles.push(new Particle(x, y, '#ffffff', 100));
    }
}

// Game Systems
let enemySpawnTimer = 0;

function spawnEnemies(dt) {
    enemySpawnTimer -= dt * 1000;
    if (enemySpawnTimer <= 0) {
        const type = Math.random() > 0.6 ? 2 : 1;
        const x = Math.random() * (canvas.width - 40);
        enemies.push(new Enemy(x, -50, type));
        let baseDelay = Math.max(400, 1800 - stage * 120);
        enemySpawnTimer = baseDelay + Math.random() * 600;
    }
}

function checkCollisions() {
    bullets.filter(b => !b.isEnemy).forEach(bullet => {
        if (!bullet.active) return;
        enemies.forEach(enemy => {
            if (!enemy.active) return;
            if (rectIntersect(bullet, enemy)) {
                bullet.active = false;
                enemy.hit();
            }
        });
        if (boss && boss.active && rectIntersect(bullet, boss)) {
            bullet.active = false;
            boss.hit();
        }
    });

    bullets.filter(b => b.isEnemy).forEach(bullet => {
        if (!bullet.active) return;
        if (rectIntersect(bullet, player)) {
            bullet.active = false;
            player.hit();
        }
    });

    enemies.forEach(enemy => {
        if (!enemy.active) return;
        if (rectIntersect(enemy, player)) {
            enemy.hit();
            player.hit();
        }
    });

    if (boss && boss.active && rectIntersect(boss, player)) {
        player.hit();
    }
}

function rectIntersect(r1, r2) {
    return !(r2.x > r1.x + r1.width || 
             r2.x + r2.width < r1.x || 
             r2.y > r1.y + r1.height ||
             r2.y + r2.height < r1.y);
}

function bossDefeated() {
    boss = null;
    bossHealthContainer.classList.add('hidden');
    bullets = [];
    enemies = [];
    
    setTimeout(() => {
        stage++;
        if (stage > MAX_STAGE) {
            gameState = 'CLEAR';
            clearScreen.classList.remove('hidden');
            hud.classList.add('hidden');
            clearScoreEl.innerText = score;
        } else {
            startStage();
        }
    }, 2500);
}

function startStage() {
    gameState = 'PLAYING';
    stageTimer = STAGE_DURATION;
    boss = null;
    bullets = [];
    enemies = [];
    player.x = canvas.width / 2 - player.width / 2;
    player.y = canvas.height - 100;
    player.invincible = 2000;
    updateHUD();
    bossHealthContainer.classList.add('hidden');
}

function startGame() {
    gameState = 'PLAYING';
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    clearScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    bossHealthContainer.classList.add('hidden');
    
    score = 0;
    lives = 3;
    bombs = 3;
    stage = 1;
    player = new Player();
    initStars();
    
    startStage();
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
}

function updateHUD() {
    scoreEl.innerText = score;
    stageEl.innerText = stage;
    livesEl.innerText = lives;
    bombsEl.innerText = bombs;
    bossNameEl.innerText = `STAGE ${stage} BOSS`;
}

function update(dt) {
    if (gameState !== 'PLAYING' && gameState !== 'BOSSFIGHT') return;

    updateStars();
    player.update(dt);
    
    if (gameState === 'PLAYING') {
        stageTimer -= dt * 1000;
        spawnEnemies(dt);
        if (stageTimer <= 0) {
            gameState = 'BOSSFIGHT';
            boss = new Boss(stage);
            bossHealthContainer.classList.remove('hidden');
        }
    }

    bullets.forEach(b => b.update(dt));
    bullets = bullets.filter(b => b.active);

    enemies.forEach(e => e.update(dt));
    enemies = enemies.filter(e => e.active);

    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => p.life > 0);

    if (boss && boss.active) {
        boss.update(dt);
    }

    checkCollisions();
}

function draw() {
    ctx.fillStyle = '#001133';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawStars();

    if (gameState === 'PLAYING' || gameState === 'BOSSFIGHT') {
        player.draw();
        bullets.forEach(b => b.draw());
        enemies.forEach(e => e.draw());
        particles.forEach(p => p.draw());
        
        if (boss && boss.active) {
            boss.draw();
        }
    }
}

function gameLoop(time) {
    const dt = (time - lastTime) / 1000;
    lastTime = time;

    if (dt < 0.1) {
        update(dt);
        draw();
    }

    if (gameState !== 'GAMEOVER' && gameState !== 'CLEAR') {
        requestAnimationFrame(gameLoop);
    } else {
        draw(); // draw final frame
    }
}

// Init
initStars();
draw();
