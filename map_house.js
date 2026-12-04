import * as THREE from 'three';

/**
 * Генератор 3D-карты: Многоэтажный жилой дом (Локация 1)
 * Улучшено освещение подъезда и квартир, добавлена стартовая комната-убежище игрока (Квартира №1).
 */
export class MultiStoryHouseMap {
    constructor(scene) {
        this.scene = scene;
        this.colliders = [];
        this.walkableSurfaces = [];
        this.interactables = [];

        this.floorsCount = 3;
        this.floorHeight = 4.0;
        this.buildingWidth = 24;
        this.buildingDepth = 20;

        this.initMaterials();
    }

    initMaterials() {
        this.materials = {
            concreteWall: new THREE.MeshStandardMaterial({
                color: 0x7a7e82,
                roughness: 0.85,
                metalness: 0.05
            }),
            innerWall: new THREE.MeshStandardMaterial({
                color: 0x968f84,
                roughness: 0.8
            }),
            floorTile: new THREE.MeshStandardMaterial({
                color: 0x58544f,
                roughness: 0.75
            }),
            woodFloor: new THREE.MeshStandardMaterial({
                color: 0x7a5638,
                roughness: 0.7
            }),
            stairs: new THREE.MeshStandardMaterial({
                color: 0x6b6f73,
                roughness: 0.85
            }),
            door: new THREE.MeshStandardMaterial({
                color: 0x6b3e22,
                roughness: 0.55
            }),
            bedMat: new THREE.MeshStandardMaterial({
                color: 0x3b5978,
                roughness: 0.8
            }),
            lootCrate: new THREE.MeshStandardMaterial({
                color: 0x3b7a47,
                roughness: 0.5
            }),
            storyNote: new THREE.MeshStandardMaterial({
                color: 0xf1c40f,
                emissive: 0x775500,
                roughness: 0.3
            }),
            outsideGround: new THREE.MeshStandardMaterial({
                color: 0x2a352c,
                roughness: 0.95
            })
        };
    }

    build() {
        this.buildEnvironment();

        for (let floor = 0; floor < this.floorsCount; floor++) {
            const baseY = floor * this.floorHeight;
            this.buildFloorStructure(floor, baseY);
            this.buildApartments(floor, baseY);

            if (floor < this.floorsCount - 1) {
                this.buildStaircase(floor, baseY);
            }
        }

        this.buildRoof(this.floorsCount * this.floorHeight);

        return {
            colliders: this.colliders,
            walkableSurfaces: this.walkableSurfaces,
            interactables: this.interactables
        };
    }

    buildEnvironment() {
        const groundGeo = new THREE.PlaneGeometry(160, 160);
        const ground = new THREE.Mesh(groundGeo, this.materials.outsideGround);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        this.scene.add(ground);

        this.walkableSurfaces.push({
            minX: -80, maxX: 80,
            minZ: -80, maxZ: 80,
            getY: () => 0
        });

        // Лёгкий туман и яркое базовое освещение, чтобы подъезд и комнаты хорошо просматривались
        this.scene.fog = new THREE.FogExp2(0x141923, 0.012);

        const hemiLight = new THREE.HemisphereLight(0xaec6eb, 0x4d463d, 1.35);
        this.scene.add(hemiLight);

        const ambientLight = new THREE.AmbientLight(0x667799, 0.85);
        this.scene.add(ambientLight);

        const moonLight = new THREE.DirectionalLight(0x9bb7e8, 1.2);
        moonLight.position.set(25, 45, 25);
        this.scene.add(moonLight);
    }

    createBox(w, h, d, x, y, z, material, isCollider = true, castShadow = false) {
        const geo = new THREE.BoxGeometry(w, h, d);
        const mesh = new THREE.Mesh(geo, material);
        mesh.position.set(x, y, z);
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
        this.scene.add(mesh);

        if (isCollider) {
            const box = new THREE.Box3().setFromObject(mesh);
            this.colliders.push(box);
        }
        return mesh;
    }

    buildFloorStructure(floor, baseY) {
        const W = this.buildingWidth;
        const D = this.buildingDepth;
        const H = this.floorHeight;
        const wallThick = 0.4;

        // Пол этажа (проём под лестницу: X от -3 до 3, Z от -9.5 до -3.5)
        this.createBox(9, 0.3, D, -7.5, baseY - 0.15, 0, this.materials.woodFloor, false, false);
        this.createBox(9, 0.3, D, 7.5, baseY - 0.15, 0, this.materials.woodFloor, false, false);
        this.createBox(6, 0.3, 13.5, 0, baseY - 0.15, 3.25, this.materials.floorTile, false, false);

        this.walkableSurfaces.push(
            { minX: -12, maxX: -3, minZ: -10, maxZ: 10, getY: () => baseY },
            { minX: 3, maxX: 12, minZ: -10, maxZ: 10, getY: () => baseY },
            { minX: -3, maxX: 3, minZ: -3.5, maxZ: 10, getY: () => baseY }
        );

        // Задняя стена
        this.createBox(W, H, wallThick, 0, baseY + H / 2, -D / 2, this.materials.concreteWall);

        // Передняя стена
        if (floor === 0) {
            this.createBox(10.5, H, wallThick, -6.75, baseY + H / 2, D / 2, this.materials.concreteWall);
            this.createBox(10.5, H, wallThick, 6.75, baseY + H / 2, D / 2, this.materials.concreteWall);
            this.createBox(3.0, 1.2, wallThick, 0, baseY + H - 0.6, D / 2, this.materials.concreteWall);
        } else {
            this.createBox(10.5, H, wallThick, -6.75, baseY + H / 2, D / 2, this.materials.concreteWall);
            this.createBox(10.5, H, wallThick, 6.75, baseY + H / 2, D / 2, this.materials.concreteWall);
            this.createBox(3.0, 1.1, wallThick, 0, baseY + 0.55, D / 2, this.materials.concreteWall);
            this.createBox(3.0, 1.0, wallThick, 0, baseY + H - 0.5, D / 2, this.materials.concreteWall);
        }

        // Боковые стены с окнами
        [-W / 2, W / 2].forEach(sideX => {
            this.createBox(wallThick, H, 6, sideX, baseY + H / 2, -7, this.materials.concreteWall);
            this.createBox(wallThick, H, 6, sideX, baseY + H / 2, 7, this.materials.concreteWall);
            this.createBox(wallThick, 1.1, 8, sideX, baseY + 0.55, 0, this.materials.concreteWall);
            this.createBox(wallThick, 1.0, 8, sideX, baseY + H - 0.5, 0, this.materials.concreteWall);
        });

        // Яркое освещение подъезда на каждом этаже (чтобы в подъезде не было темно)
        const hallLight = new THREE.PointLight(0xffdfa8, 4.5, 22, 1.2);
        hallLight.position.set(0, baseY + H - 0.5, 2.5);
        this.scene.add(hallLight);

        const stairLight = new THREE.PointLight(0xdbe8ff, 3.8, 18, 1.2);
        stairLight.position.set(0, baseY + H - 0.5, -6.5);
        this.scene.add(stairLight);
    }

    buildApartments(floor, baseY) {
        const H = this.floorHeight;
        const wallThick = 0.25;

        // Освещение внутри левой и правой квартир
        const leftRoomLight = new THREE.PointLight(0xffe6bd, 3.2, 18, 1.2);
        leftRoomLight.position.set(-7.5, baseY + H - 0.6, 2.0);
        this.scene.add(leftRoomLight);

        const rightRoomLight = new THREE.PointLight(0xffe6bd, 3.2, 18, 1.2);
        rightRoomLight.position.set(7.5, baseY + H - 0.6, 2.0);
        this.scene.add(rightRoomLight);

        // Стены между подъездом (X = -3 и X = +3) и квартирами с дверями
        [-3, 3].forEach((wallX, idx) => {
            this.createBox(wallThick, H, 12, wallX, baseY + H / 2, -4, this.materials.innerWall);
            this.createBox(wallThick, H, 6.2, wallX, baseY + H / 2, 6.9, this.materials.innerWall);
            this.createBox(wallThick, 1.2, 1.8, wallX, baseY + H - 0.6, 2.9, this.materials.innerWall);

            const doorMesh = this.createBox(0.15, 2.7, 1.7, wallX, baseY + 1.35, 2.9, this.materials.door, true);
            const colliderRef = this.colliders[this.colliders.length - 1];

            this.interactables.push({
                mesh: doorMesh,
                type: 'door',
                isOpen: false,
                label: `Дверь в квартиру №${floor * 2 + idx + 1}`,
                onInteract: (item) => {
                    item.isOpen = !item.isOpen;
                    if (item.isOpen) {
                        doorMesh.rotation.y = Math.PI / 2;
                        doorMesh.position.x = wallX + (wallX < 0 ? -0.8 : 0.8);
                        doorMesh.position.z = 2.1;
                        colliderRef.makeEmpty();
                    } else {
                        doorMesh.rotation.y = 0;
                        doorMesh.position.x = wallX;
                        doorMesh.position.z = 2.9;
                        colliderRef.setFromObject(doorMesh);
                    }
                }
            });
        });

        // В Квартире №1 (1-й этаж, слева) — кровать и стол убежища игрока (рядом со спавном X=-7.5, Z=3.5)
        if (floor === 0) {
            this.createBox(1.4, 0.55, 2.2, -10.2, baseY + 0.275, 1.5, this.materials.bedMat);
            this.createBox(1.6, 0.8, 0.9, -9.8, baseY + 0.4, 6.2, this.materials.door);
        }

        // Стол и ящик с лутом в левой квартире
        this.createBox(2.2, 0.8, 1.2, -9.5, baseY + 0.4, -6, this.materials.door);
        const leftCrate = this.createBox(0.9, 0.9, 0.9, -10.5, baseY + 0.45, 7.5, this.materials.lootCrate);
        this.interactables.push({
            mesh: leftCrate,
            type: 'loot',
            looted: false,
            label: `Ящик с припасами (Этаж ${floor + 1}, Кв. ${floor * 2 + 1})`,
            onInteract: (item) => {
                if (!item.looted) {
                    item.looted = true;
                    item.label = 'Пустой ящик';
                    leftCrate.material = this.materials.stairs;
                    alert(`Вы обыскали ящик на ${floor + 1}-м этаже! Найдено: Консервы x1, Бинт x1, Металлолом x2.`);
                }
            }
        });

        // Шкаф в правой квартире
        this.createBox(1.0, 2.2, 2.4, 10.8, baseY + 1.1, -5, this.materials.door);

        if (floor === 2) {
            const noteMesh = this.createBox(0.5, 0.15, 0.4, 9.0, baseY + 0.9, 6.0, this.materials.storyNote, false);
            this.createBox(1.8, 0.8, 1.2, 9.0, baseY + 0.4, 6.0, this.materials.door);
            this.interactables.push({
                mesh: noteMesh,
                type: 'story',
                label: 'Старая рация и дневник (Начать сюжет)',
                onInteract: () => {
                    alert('ЗАПИСЬ №1: "Если кто-то слышит... Зомби прорвали периметр внизу. На крыше остался мой рюкзак с ключом от подвала и дробовиком. Выбирайся на крышу!"');
                }
            });
        }
    }

    buildStaircase(floor, baseY) {
        const steps = 16;
        const startZ = -3.8;
        const endZ = -9.2;
        const totalDepth = endZ - startZ;
        const stepDepth = Math.abs(totalDepth) / steps;
        const stepHeight = this.floorHeight / steps;

        for (let i = 0; i < steps; i++) {
            const sy = baseY + (i + 0.5) * stepHeight;
            const sz = startZ - (i + 0.5) * stepDepth;
            this.createBox(3.6, stepHeight, stepDepth + 0.05, 0, sy, sz, this.materials.stairs, false);
        }

        this.walkableSurfaces.push({
            minX: -2.2,
            maxX: 2.2,
            minZ: endZ - 0.5,
            maxZ: startZ + 0.5,
            getY: (x, z) => {
                const progress = THREE.MathUtils.clamp((startZ - z) / (startZ - endZ), 0, 1);
                return baseY + progress * this.floorHeight;
            }
        });

        this.createBox(5.6, 0.3, 1.5, 0, baseY + this.floorHeight - 0.15, -9.2, this.materials.floorTile, false);
        this.walkableSurfaces.push({
            minX: -2.8, maxX: 2.8,
            minZ: -10.0, maxZ: -8.5,
            getY: () => baseY + this.floorHeight
        });
    }

    buildRoof(roofY) {
        this.createBox(this.buildingWidth + 0.6, 0.4, this.buildingDepth + 0.6, 0, roofY - 0.2, 0, this.materials.concreteWall, false);
        this.walkableSurfaces.push({
            minX: -12, maxX: 12,
            minZ: -10, maxZ: 10,
            getY: () => roofY
        });

        const pH = 1.1;
        this.createBox(this.buildingWidth, pH, 0.3, 0, roofY + pH / 2, -10, this.materials.concreteWall);
        this.createBox(this.buildingWidth, pH, 0.3, 0, roofY + pH / 2, 10, this.materials.concreteWall);
        this.createBox(0.3, pH, this.buildingDepth, -12, roofY + pH / 2, 0, this.materials.concreteWall);
        this.createBox(0.3, pH, this.buildingDepth, 12, roofY + pH / 2, 0, this.materials.concreteWall);
    }
}
