import * as THREE from 'three';

/**
 * Контроллер игрока от первого лица (FPS):
 * - Плавный вход и выход на лестницы без прыжка
 * - Запрет воздушного прыжка при падении с высоты/лестницы без прыжка
 */
export class PlayerController {
    constructor(camera, scene, mapData, options = {}) {
        this.camera = camera;
        this.scene = scene;
        this.mapData = mapData;
        this.isTouchDevice = Boolean(options.isTouchDevice);

        // Старт внутри Квартиры №1 на 1-м этаже, лицом к двери в подъезд
        this.position = new THREE.Vector3(-7.5, 0, 3.5);
        this.velocity = new THREE.Vector3(0, 0, 0);
        this.eyeHeight = 1.7;
        this.radius = 0.36;

        this.yaw = -Math.PI / 2;
        this.pitch = 0;
        this.isGrounded = true;
        this.stamina = 100;

        this.keys = {};
        this.joystickVector = { x: 0, y: 0 };
        this.touchSprintActive = false;
        this.touchJumpQueued = false;

        this.raycaster = new THREE.Raycaster();
        this.raycaster.far = 3.6;
        this.currentTarget = null;

        this.setupFlashlight();
        this.bindEvents();
        this.bindTouchControls();
        this.syncCameraAndHUD();
    }

    setupFlashlight() {
        this.flashlight = new THREE.SpotLight(0xfff7e6, 5.0, 32, Math.PI / 4.5, 0.4, 1.0);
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
            if (e.code === 'KeyF') this.toggleFlashlight();
            if (e.code === 'KeyE') this.triggerInteract();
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
        const maxRadius = 36;

        const updateStickFromClientPos = (clientX, clientY) => {
            if (!joystickZone || !joystickStick) return;
            const rect = joystickZone.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;

            let dx = clientX - centerX;
            let dy = clientY - centerY;
            const dist = Math.hypot(dx, dy);

            if (dist > maxRadius) {
                dx = (dx / dist) * maxRadius;
                dy = (dy / dist) * maxRadius;
            }

            joystickStick.style.transform = `translate(${dx}px, ${dy}px)`;
            this.joystickVector.x = dx / maxRadius;
            this.joystickVector.y = -dy / maxRadius;
        };

        const resetStick = () => {
            joystickTouchId = null;
            this.joystickVector.x = 0;
            this.joystickVector.y = 0;
            if (joystickStick) {
                joystickStick.style.transform = 'translate(0px, 0px)';
            }
        };

        if (joystickZone) {
            joystickZone.addEventListener('touchstart', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const touch = e.changedTouches[0];
                joystickTouchId = touch.identifier;
                updateStickFromClientPos(touch.clientX, touch.clientY);
            }, { passive: false });

            joystickZone.addEventListener('touchmove', (e) => {
                e.preventDefault();
                e.stopPropagation();
                for (const touch of e.touches) {
                    if (touch.identifier === joystickTouchId) {
                        updateStickFromClientPos(touch.clientX, touch.clientY);
                        break;
                    }
                }
            }, { passive: false });

            joystickZone.addEventListener('touchend', (e) => {
                for (const touch of e.changedTouches) {
                    if (touch.identifier === joystickTouchId) {
                        resetStick();
                        break;
                    }
                }
            });

            joystickZone.addEventListener('touchcancel', resetStick);
        }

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
            for (const touch of e.touches) {
                if (touch.identifier === lookTouchId) {
                    const dx = touch.clientX - lastLookX;
                    const dy = touch.clientY - lastLookY;
                    lastLookX = touch.clientX;
                    lastLookY = touch.clientY;

                    const touchSensitivity = 0.005;
                    this.yaw -= dx * touchSensitivity;
                    this.pitch -= dy * touchSensitivity;
                    this.pitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.pitch));
                    break;
                }
            }
        }, { passive: true });

        const releaseLook = (e) => {
            for (const touch of e.changedTouches) {
                if (touch.identifier === lookTouchId) {
                    lookTouchId = null;
                    break;
                }
            }
        };
        document.addEventListener('touchend', releaseLook);
        document.addEventListener('touchcancel', releaseLook);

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
                // Допускаем плавный заход на ступени/лестницу в пределах 1.25 м выше текущей высоты ног
                if (surfY <= currentY + 1.25 && surfY > bestY) {
                    bestY = surfY;
                }
            }
        }
        return bestY === -100 ? 0 : bestY;
    }

    checkWallCollision(nextX, nextZ, footY) {
        // Нижняя граница бокса игрока приподнята на 0.45 м, чтобы не цепляться за ступени лестницы
        const playerBox = new THREE.Box3(
            new THREE.Vector3(nextX - this.radius, footY + 0.45, nextZ - this.radius),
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

    syncCameraAndHUD() {
        this.camera.position.set(this.position.x, this.position.y + this.eyeHeight, this.position.z);
        const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
        this.camera.quaternion.setFromEuler(euler);

        this.flashlight.position.copy(this.camera.position);
        const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
        this.flashlightTarget.position.copy(this.camera.position).add(lookDir);

        this.checkInteractions();
        this.updateHUD();
    }

    update(delta) {
        const wantsSprint = Boolean(this.keys['ShiftLeft'] || this.touchSprintActive);
        const isSprinting = wantsSprint && this.stamina > 5;
        const speed = isSprinting ? 7.8 : 4.5;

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

        // Если игрок оторвался от опоры (упал в проём / сошёл с выступа без прыжка), снимаем флаг земли
        if (this.position.y - groundY > 0.08 && this.velocity.y <= 0) {
            this.isGrounded = false;
        }

        // Прыжок разрешён только при реальном контакте с землёй/опорой
        if ((this.keys['Space'] || this.touchJumpQueued) && this.isGrounded && Math.abs(this.position.y - groundY) <= 0.08) {
            this.velocity.y = 6.2;
            this.isGrounded = false;
        }
        this.touchJumpQueued = false;

        this.velocity.y -= 18.0 * delta;
        this.position.y += this.velocity.y * delta;

        // Плавный подъём по лестнице при ходьбе вверх
        if (groundY > this.position.y && groundY - this.position.y <= 1.25 && this.velocity.y <= 0 && inputMag > 0.05) {
            this.position.y = groundY;
            this.velocity.y = 0;
            this.isGrounded = true;
        } else if (this.position.y <= groundY) {
            this.position.y = groundY;
            this.velocity.y = 0;
            this.isGrounded = true;
        }

        this.syncCameraAndHUD();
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
        const floorNum = Math.floor((this.position.y + 0.35) / 4.0) + 1;
        let floorText = `Этаж: ${floorNum}`;
        if (floorNum === 1) {
            floorText = this.position.x < -3 ? '1 (Квартира №1 — Ваша комната)' : (this.position.x > 3 ? '1 (Квартира №2)' : '1 (Подъезд и лестница)');
        } else if (floorNum === 2) {
            floorText = '2 (Жилой этаж — квартиры №3–4)';
        } else if (floorNum === 3) {
            floorText = '3 (Верхний этаж — квартиры №5–6)';
        } else if (floorNum >= 4) {
            floorText = 'Крыша здания';
        }

        document.getElementById('floor-indicator').textContent = `Этаж: ${floorText}`;
        document.getElementById('coords-indicator').textContent =
            `X: ${this.position.x.toFixed(1)} | Y: ${this.position.y.toFixed(1)} | Z: ${this.position.z.toFixed(1)}`;
        document.getElementById('stamina-fill').style.width = `${this.stamina}%`;
    }
}
