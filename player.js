import * as THREE from 'three';

/**
 * Контроллер игрока от первого лица (FPS):
 * - Передвижение WASD, бег (Shift), прыжок (Space)
 * - Коллизии со стенами здания
 * - Определение текущего этажа и высоты по лестницам
 * - Фонарик (F) и взаимодействие с объектами (E)
 */
export class PlayerController {
    constructor(camera, scene, mapData) {
        this.camera = camera;
        this.scene = scene;
        this.mapData = mapData;

        // Позиция ног игрока (старт у входа на 1-м этаже)
        this.position = new THREE.Vector3(0, 0, 8.0);
        this.velocity = new THREE.Vector3(0, 0, 0);
        this.eyeHeight = 1.7;
        this.radius = 0.4;

        this.yaw = 0;
        this.pitch = 0;
        this.isGrounded = true;
        this.stamina = 100;

        this.keys = {};
        this.raycaster = new THREE.Raycaster();
        this.raycaster.far = 3.2;
        this.currentTarget = null;

        this.setupFlashlight();
        this.bindEvents();
    }

    setupFlashlight() {
        this.flashlight = new THREE.SpotLight(0xfff5e0, 3.5, 28, Math.PI / 5, 0.45, 1.2);
        this.flashlight.castShadow = true;
        this.flashlightTarget = new THREE.Object3D();
        this.scene.add(this.flashlight);
        this.scene.add(this.flashlightTarget);
        this.flashlight.target = this.flashlightTarget;
        this.flashlightOn = true;
    }

    bindEvents() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;

            if (e.code === 'KeyF') {
                this.flashlightOn = !this.flashlightOn;
                this.flashlight.visible = this.flashlightOn;
            }

            if (e.code === 'KeyE' && this.currentTarget) {
                this.currentTarget.onInteract(this.currentTarget);
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });

        document.addEventListener('mousemove', (e) => {
            if (document.pointerLockElement) {
                const sensitivity = 0.0022;
                this.yaw -= e.movementX * sensitivity;
                this.pitch -= e.movementY * sensitivity;
                this.pitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.pitch));
            }
        });
    }

    getGroundHeight(x, z, currentY) {
        let bestY = -100;
        for (const surf of this.mapData.walkableSurfaces) {
            if (x >= surf.minX && x <= surf.maxX && z >= surf.minZ && z <= surf.maxZ) {
                const surfY = surf.getY(x, z);
                // Выбираем поверхность, которая не выше пояса игрока (чтобы не телепортировало на верхний этаж)
                if (surfY <= currentY + 1.1 && surfY > bestY) {
                    bestY = surfY;
                }
            }
        }
        return bestY === -100 ? 0 : bestY;
    }

    checkWallCollision(nextX, nextZ, footY) {
        const playerBox = new THREE.Box3(
            new THREE.Vector3(nextX - this.radius, footY + 0.35, nextZ - this.radius),
            new THREE.Vector3(nextX + this.radius, footY + this.eyeHeight, nextZ + this.radius)
        );

        for (const box of this.mapData.colliders) {
            if (box.isEmpty()) continue;
            if (playerBox.intersectsBox(box)) {
                return true;
            }
        }
        return false;
    }

    update(delta) {
        const isSprinting = this.keys['ShiftLeft'] && this.stamina > 5;
        const speed = isSprinting ? 7.5 : 4.2;

        if (isSprinting && (this.keys['KeyW'] || this.keys['KeyS'] || this.keys['KeyA'] || this.keys['KeyD'])) {
            this.stamina = Math.max(0, this.stamina - 22 * delta);
        } else {
            this.stamina = Math.min(100, this.stamina + 14 * delta);
        }

        // Направление движения
        const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        const moveDir = new THREE.Vector3();

        if (this.keys['KeyW']) moveDir.add(forward);
        if (this.keys['KeyS']) moveDir.sub(forward);
        if (this.keys['KeyD']) moveDir.add(right);
        if (this.keys['KeyA']) moveDir.sub(right);

        if (moveDir.lengthSq() > 0) {
            moveDir.normalize();
        }

        // Раздельная проверка коллизий по X и Z (скольжение вдоль стен)
        const nextX = this.position.x + moveDir.x * speed * delta;
        if (!this.checkWallCollision(nextX, this.position.z, this.position.y)) {
            this.position.x = nextX;
        }

        const nextZ = this.position.z + moveDir.z * speed * delta;
        if (!this.checkWallCollision(this.position.x, nextZ, this.position.y)) {
            this.position.z = nextZ;
        }

        // Гравитация и прыжки
        const groundY = this.getGroundHeight(this.position.x, this.position.z, this.position.y);

        if (this.keys['Space'] && this.isGrounded) {
            this.velocity.y = 6.2;
            this.isGrounded = false;
        }

        this.velocity.y -= 18.0 * delta;
        this.position.y += this.velocity.y * delta;

        if (this.position.y <= groundY) {
            this.position.y = groundY;
            this.velocity.y = 0;
            this.isGrounded = true;
        }

        // Обновление камеры
        this.camera.position.set(this.position.x, this.position.y + this.eyeHeight, this.position.z);
        const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
        this.camera.quaternion.setFromEuler(euler);

        // Обновление фонарика
        this.flashlight.position.copy(this.camera.position);
        const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
        this.flashlightTarget.position.copy(this.camera.position).add(lookDir);

        // Проверка интерактивных объектов перед взглядом
        this.checkInteractions();
        this.updateHUD();
    }

    checkInteractions() {
        this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
        const meshes = this.mapData.interactables.map(item => item.mesh);
        const hits = this.raycaster.intersectObjects(meshes);

        const promptEl = document.getElementById('interaction-prompt');
        if (hits.length > 0) {
            const hitMesh = hits[0].object;
            this.currentTarget = this.mapData.interactables.find(i => i.mesh === hitMesh);
            if (this.currentTarget) {
                promptEl.textContent = `[E] ${this.currentTarget.label}`;
                promptEl.classList.remove('hidden');
                return;
            }
        }
        this.currentTarget = null;
        promptEl.classList.add('hidden');
    }

    updateHUD() {
        const floorNum = Math.floor((this.position.y + 0.5) / 4.0) + 1;
        const floorNames = {
            1: '1 (Подъезд и квартиры №1–2)',
            2: '2 (Жилой этаж — квартиры №3–4)',
            3: '3 (Верхний этаж — квартиры №5–6)',
            4: 'Крыша здания'
        };
        document.getElementById('floor-indicator').textContent = `Этаж: ${floorNames[floorNum] || floorNum}`;
        document.getElementById('coords-indicator').textContent =
            `X: ${this.position.x.toFixed(1)} | Y: ${this.position.y.toFixed(1)} | Z: ${this.position.z.toFixed(1)}`;
        document.getElementById('stamina-fill').style.width = `${this.stamina}%`;
    }
}
