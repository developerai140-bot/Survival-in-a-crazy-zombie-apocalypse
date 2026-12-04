import * as THREE from 'three';
import { MultiStoryHouseMap } from './map_house.js';
import { PlayerController } from './player.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090b10);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const houseMap = new MultiStoryHouseMap(scene);
const mapData = houseMap.build();

const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
const player = new PlayerController(camera, scene, mapData, { isTouchDevice });

const startScreen = document.getElementById('start-screen');
const startBtn = document.getElementById('start-btn');
const mobileControls = document.getElementById('mobile-controls');

let isPlaying = false;

startBtn.addEventListener('click', () => {
    isPlaying = true;
    startScreen.classList.add('hidden');

    if (isTouchDevice) {
        if (mobileControls) mobileControls.classList.remove('hidden');
    } else if (document.body.requestPointerLock) {
        try {
            document.body.requestPointerLock();
        } catch (err) {
            // Игнорируем ошибку блокировки курсора, если браузер запретил
        }
    }
});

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

    const canUpdate = isTouchDevice ? isPlaying : (document.pointerLockElement === document.body);
    if (canUpdate) {
        player.update(delta);
    }

    renderer.render(scene, camera);
}

animate();
