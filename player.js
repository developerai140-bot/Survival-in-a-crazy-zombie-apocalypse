import * as THREE from 'three';

/**
 * Контроллер игрока от первого лица (FPS) с поддержкой:
 * - ПК: WASD, Shift, Space, мышь (Pointer Lock)
 * - Телефон/тачскрин: виртуальный джойстик слева, свайп-обзор по экрану, кнопки действий справа
 */
export class PlayerController {
    constructor(camera, scene, mapData, options = {}) {
        this.camera = camera;
        this.scene = scene;
        this.mapData = mapData;
        this.isTouchDevice = Boolean(options.isTouchDevice);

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
        this.joystickVector = { x: 0, y: 0 }; // x: влево/вправо (-1..1), y: вперёд/назад (-1..1)
        this.touchSprintActive = false;
        this.touchJumpQueued = false;

        this.raycaster = new THREE.Raycaster();
        this.raycaster.far = 3.4;
        this.currentTarget = null;

        this.setupFlashlight();
        this.bindEvents();
        if (this.isTouchDevice) {
            this.bindTouchControls();
        }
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

    toggleFlashlight() {
        this.flashlightOn = !this.flashlightOn;
        this.flashlight.visible = this.flashlightOn;
    }

    triggerInteract() {
        if (this.currentTarget) {
            this.currentTarget.onInteract(this.currentTarget);
        }
    }

    bindEvents() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;

            if (e.code === 'KeyF') {
                this.toggleFlashlight();
            }

            if (e.code === 'KeyE') {
                this.triggerInteract();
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

    bindTouchControls() {
        const joystickZone = document.getElementById('joystick-zone');
        const joystickStick = document.getElementById('joystick-stick');
        const btnInteract = document.getElementById('btn-interact');
        const btnJump = document.getElementById('btn-jump');
        const btnSprint = document.getElementById('btn-sprint');
        const btnFlashlight = document.getElementById('btn-flashlight');

        let joystickTouchId = null;
        let lookTouchId = null;
        let lastLookX = 0;
        let lastLookY = 0;
        const maxRadius = 34;

        const resetStick = () => {
            joystickTouchId = null;
            this.joystickVector.x = 0;
            this.joystickVector.y = 0;
            if (joystickStick) {
                joystickStick.style.transform = 'translate(0px, 0px)';
            }
        };

        if (joystickZone && joystickStick) {
            joystickZone.addEventListener('touchstart', (e) => {
                e.preventDefault();
                const touch = e.changedTouches[0];
                joystickTouchId = touch.identifier;
            }, { passive: false });

            joystickZone.addEventListener('touchmove', (e) => {
                e.preventDefault();
                for (const touch of e.changedTouches) {
                    if (touch.identifier === joystickTouchId) {
                        const rect = joystickZone.getBoundingClientRect();
                        const centerX = rect.left + rect.width / 2;
                        const centerY = rect.top + rect.height / 2;

                        let dx = touch.clientX - centerX;
                        let dy = touch.clientY - centerY;
                        const dist = Math.hypot(dx, dy);

                        if (dist > maxRadius) {
                            dx = (dx / dist) * maxRadius;
                            dy = (dy / dist) * maxRadius;
                        }

                        joystickStick.style.transform = `translate(${dx}px, ${dy}px)`;
                        this.joystickVector.x = dx / maxRadius;
                        // Вверх на экране — отрицательный dy, но положительный шаг вперёд
                        this.joystickVector.y = -dy / maxRadius;
                    }
                }
            }, { passive: false });

            joystickZone.addEventListener('touchend', resetStick);
            joystickZone.addEventListener('touchcancel', resetStick);
        }

        // Свайп по остальной части экрана для поворота камеры (обзор)
        document.addEventListener('touchstart', (e) => {
            for (const touch of e.changedTouches) {
                const target = touch.target;
                if (target && (target.closest('#joystick-zone') || target.closest('#action-buttons') || target.closest('#start-screen'))) {
                    continue;
                }
                if (lookTouchId === null) {
                    lookTouchId = touch.identifier;
                    lastLookX = touch.clientX;
                    lastLookY = touch.clientY;
                }
            }
        }, { passive: true });

        document.addEventListener('touchmove', (e) => {
            for (const touch of e.changedTouches) {
                if (touch.identifier === lookTouchId) {
                    const dx = touch.clientX - lastLookX;
                    const dy = touch.clientY - lastLookY;
                    lastLookX = touch.clientX;
                    lastLookY = touch.clientY;

                    const touchSensitivity = 0.0045;
                    this.yaw -= dx * touchSensitivity;
                    this.pitch -= dy * touchSensitivity;
                    this.pitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.pitch));
                }
            }
        }, { passive: true });

        const releaseLookTouch = (e) => {
            for (const touch of e.changedTouches) {
                if (touch.identifier === lookTouchId) {
                    lookTouchId = null;
                }
            }
        };
        document.addEventListener('touchend', releaseLookTouch);
        document.addEventListener('touchcancel', releaseLookTouch);

        // Кнопки действий справа
        if (btnInteract) {
            btnInteract.addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.triggerInteract();
            }, { passive: false });
        }

        if (btnJump) {
            btnJump.addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.touchJumpQueued = true;
            }, { passive: false });
        }

        if (btnSprint) {
            btnSprint.addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.touchSprintActive = true;
                btnSprint.classList.add('active');
            }, { passive: false });

            const stopSprint = () => {
                this.touchSprintActive = false;
                btnSprint.classList.remove('active');
            };
            btnSprint.addEventListener('touchend', stopSprint);
            btnSprint.addEventListener('touchcancel', stopSprint);
        }

        if (btnFlashlight) {
            btnFlashlight.addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.toggleFlashlight();
            }, { passive: false });
        }
    }

    getGroundHeight(x, z, currentY) {
        let bestY = -100;
        for (const surf of this.mapData.walkableSurfaces) {
            if (x >= surf.minX && x <= surf.maxX && z >= surf.minZ && z <= surf.maxZ) {
                const surfY = surf.getY(x, z);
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
        const wantsSprint = Boolean(this.keys['ShiftLeft'] || this.touchSprintActive);
        const isSprinting = wantsSprint && this.stamina > 5;
        const speed = isSprinting ? 7.5 : 4.2;

        // Ввод с клавиатуры + виртуальный джойстик
        let forwardInput = this.joystickVector.y;
        let strafeInput = this.joystickVector.x;

        if (this.keys['KeyW']) forwardInput += 1;
        if (this.keys['KeyS']) forwardInput -= 1;
        if (this.keys['KeyD']) strafeInput += 1;
        if (this.keys['KeyA']) strafeInput -= 1;

        const inputMag = Math.hypot(strafeInput, forwardInput);
        if (inputMag > 1) {
            strafeInput /= inputMag;
            forwardInput /= inputMag;
        }

        if (isSprinting && inputMag > 0.05) {
            this.stamina = Math.max(0, this.stamina - 22 * delta);
        } else {
            this.stamina = Math.min(100, this.stamina + 14 * delta);
        }

        const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        const moveDir = new THREE.Vector3();

        moveDir.addScaledVector(forward, forwardInput);
        moveDir.addScaledVector(right, strafeInput);

        const nextX = this.position.x + moveDir.x * speed * delta;
        if (!this.checkWallCollision(nextX, this.position.z, this.position.y)) {
            this.position.x = nextX;
        }

        const nextZ = this.position.z + moveDir.z * speed * delta;
        if (!this.checkWallCollision(this.position.x, nextZ, this.position.y)) {
            this.position.z = nextZ;
        }

        const groundY = this.getGroundHeight(this.position.x, this.position.z, this.position.y);

        if ((this.keys['Space'] || this.touchJumpQueued) && this.isGrounded) {
            this.velocity.y = 6.2;
            this.isGrounded = false;
        }
        this.touchJumpQueued = false;

        this.velocity.y -= 18.0 * delta;
        this.position.y += this.velocity.y * delta;

        if (this.position.y <= groundY) {
            this.position.y = groundY;
            this.velocity.y = 0;
            this.isGrounded = true;
        }

        this.camera.position.set(this.position.x, this.position.y + this.eyeHeight, this.position.z);
        const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
        this.camera.quaternion.setFromEuler(euler);

        this.flashlight.position.copy(this.camera.position);
        const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
        this.flashlightTarget.position.copy(this.camera.position).add(lookDir);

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
