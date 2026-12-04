import * as THREE from 'three';
import { MultiStoryHouseMap } from './map_house.js';
import { PlayerController } from './player.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x121722);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
document.body.appendChild(renderer.domElement);

const houseMap = new MultiStoryHouseMap(scene);
const mapData = houseMap.build();

const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || (window.innerWidth <= 1024);
const player = new PlayerController(camera, scene, mapData, { isTouchDevice });

const startScreen = document.getElementById('start-screen');
const startBtn = document.getElementById('start-btn');
const mobileControls = document.getElementById('mobile-controls');

let isPlaying = false;

const enterGame = () => {
    isPlaying = true;
    startScreen.classList.add('hidden');
    if (mobileControls) {
        mobileControls.classList.remove('hidden');
    }

    if (!isTouchDevice && document.body.requestPointerLock) {
        try {
            document.body.requestPointerLock();
        } catch (err) {
            // Игнорируем отказ блокировки курсора
        }
    }
};

startBtn.addEventListener('click', enterGame);
startBtn.addEventListener('touchend', (e) => {
    e.preventDefault();
    enterGame();
}, { passive: false });

document.addEventListener('pointerlockchange', () => {
    if (isTouchDevice) return;
    if (document.pointerLockElement === document.body) {
        startScreen.classList.add('hidden');
    } else if (isPlaying) {
        startScreen.classList.remove('hidden');
        isPlaying = false;
    }
});

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.1);

    const canUpdate = isPlaying && (isTouchDevice || document.pointerLockElement === document.body || !document.pointerLockElement);
    if (canUpdate) {
        player.update(delta);
    }

    renderer.render(scene, camera);
}

animate();
