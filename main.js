import * as THREE from 'three';
import { MultiStoryHouseMap } from './map_house.js';
import { PlayerController } from './player.js';

// Инициализация сцены, камеры и рендера
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090b10);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// Строим первую локацию: Многоэтажный дом
const houseMap = new MultiStoryHouseMap(scene);
const mapData = houseMap.build();

// Инициализируем игрока
const player = new PlayerController(camera, scene, mapData);

// Управление блокировкой курсора (Pointer Lock)
const startScreen = document.getElementById('start-screen');
const startBtn = document.getElementById('start-btn');

startBtn.addEventListener('click', () => {
    document.body.requestPointerLock();
});

document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === document.body) {
        startScreen.classList.add('hidden');
    } else {
        startScreen.classList.remove('hidden');
    }
});

// Адаптация под размер окна
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Главный игровой цикл
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.1);

    if (document.pointerLockElement === document.body) {
        player.update(delta);
    }

    renderer.render(scene, camera);
}

animate();
