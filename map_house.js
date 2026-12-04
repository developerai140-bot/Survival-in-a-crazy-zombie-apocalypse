import * as THREE from 'three';

/**
 * Генератор 3D-карты: Многоэтажный жилой дом (Локация 1)
 * Исправления v4:
 * - Убрано наложение плоскостей пола/перекрытий (нет мерцания и смешивания текстур).
 * - Двери квартир точно подогнаны под дверные проёмы (Z от 2.0 до 3.8, высота до 2.8).
 * - Добавлена входная дверь в подъезд на 1-м этаже (Z = 10), чтобы проём не был пустым.
 * - Лестничный марш идёт плавно от Z = -3.4 (нижний этаж) до Z = -8.4 (верхний этаж) с верхней площадкой (Z от -8.4 до -9.8), без перекрытия стенами или потолочными плитами.
 */
export class MultiStoryHouseMap {
    constructor(scene) {
        this.scene = scene;
        this.colliders = [];
        this.walkableSurfaces = [];
        this.interactables = [];

        this.floorsCount = 3;
        this.floorHeight = 4.0;
        this.buildingWidth = 24;  // X: -12 .. +12
        this.buildingDepth = 20;  // Z: -10 .. +10

        this.initMaterials();
    }

    initMaterials() {
        this.materials = {
            concreteWall: new THREE.MeshStandardMaterial({
                color: 0x7a7e82,
                roughness: 0.85,
                metalness: 0.05,
                polygonOffset: true,
                polygonOffsetFactor: 1,
                polygonOffsetUnits: 1
            }),
            innerWall: new THREE.MeshStandardMaterial({
                color: 0x968f84,
                roughness: 0.8,
                polygonOffset: true,
                polygonOffsetFactor: 1,
                polygonOffsetUnits: 1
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
            frontDoor: new THREE.MeshStandardMaterial({
                color: 0x3b4d5e,
                roughness: 0.5,
                metalness: 0.25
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
        ground.position.y = -0.02;
        ground.receiveShadow = true;
        this.scene.add(ground);

        this.walkableSurfaces.push({
            minX: -80, maxX: 80,
            minZ: -80, maxZ: 80,
            getY: () => 0
        });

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

        // Верхняя поверхность пола ровно на baseY (толщина 0.24 -> центр baseY - 0.12)
        const slabThick = 0.24;
        const slabCenterY = baseY - slabThick / 2;

        // Левая часть этажа (X: -12 .. -3, Z: -10 .. 10 -> ширина 9, центр -7.5)
        this.createBox(9.0, slabThick, D, -7.5, slabCenterY, 0, this.materials.woodFloor, false, false);
        // Правая часть этажа (X: 3 .. 12, Z: -10 .. 10 -> ширина 9, центр +7.5)
        this.createBox(9.0, slabThick, D, 7.5, slabCenterY, 0, this.materials.woodFloor, false, false);
        // Передняя часть подъезда (X: -3 .. 3, Z: -3.4 .. 10 -> ширина 6, глубина 13.4, центр Z = 3.3)
        this.createBox(6.0, slabThick, 13.4, 0, slabCenterY, 3.3, this.materials.floorTile, false, false);
        // Небольшая полоса пола за лестничным проёмом у задней стены (X: -3 .. 3, Z: -10 .. -9.8 -> глубина 0.2, центр Z = -9.9)
        this.createBox(6.0, slabThick, 0.2, 0, slabCenterY, -9.9, this.materials.floorTile, false, false);

        // Проходимые поверхности пола этажа (лестничный проём X: -2.4..2.4, Z: -9.8..-3.4 остаётся открытым для марша)
        this.walkableSurfaces.push(
            { minX: -12, maxX: -3, minZ: -10, maxZ: 10, getY: () => baseY },
            { minX: 3, maxX: 12, minZ: -10, maxZ: 10, getY: () => baseY },
            { minX: -3, maxX: 3, minZ: -3.4, maxZ: 10, getY: () => baseY },
            { minX: -3, maxX: 3, minZ: -10, maxZ: -9.8, getY: () => baseY }
        );

        // Задняя стена (Z = -10)
        this.createBox(W, H, wallThick, 0, baseY + H / 2, -D / 2, this.materials.concreteWall);

        // Передняя стена (Z = +10)
        // Проём в центре: X от -1.5 до +1.5 (ширина 3.0), высота двери до 2.8
        this.createBox(10.5, H, wallThick, -6.75, baseY + H / 2, D / 2, this.materials.concreteWall);
        this.createBox(10.5, H, wallThick, 6.75, baseY + H / 2, D / 2, this.materials.concreteWall);
        // Перемычка над проёмом (от Y = baseY + 2.8 до baseY + 4.0 -> высота 1.2, центр baseY + 3.4)
        this.createBox(3.0, 1.2, wallThick, 0, baseY + 3.4, D / 2, this.materials.concreteWall);

        // На 1-м этаже ставим интерактивную входную дверь в подъезд (в проёме X: -1.5 .. +1.5, высота 2.8)
        if (floor === 0) {
            const frontDoor = this.createBox(2.8, 2.78, 0.14, 0, baseY + 1.39, D / 2, this.materials.frontDoor, true);
            const frontCollider = this.colliders[this.colliders.length - 1];
            this.interactables.push({
                mesh: frontDoor,
                type: 'door',
                isOpen: false,
                label: 'Входная дверь в подъезд',
                onInteract: (item) => {
                    item.isOpen = !item.isOpen;
                    if (item.isOpen) {
                        frontDoor.rotation.y = Math.PI / 2;
                        frontDoor.position.set(1.35, baseY + 1.39, D / 2 - 1.2);
                        frontCollider.makeEmpty();
                    } else {
                        frontDoor.rotation.y = 0;
                        frontDoor.position.set(0, baseY + 1.39, D / 2);
                        frontCollider.setFromObject(frontDoor);
                    }
                }
            });
        } else {
            // На верхних этажах окно в подъезде (подоконник 1.1, перемычка 1.0, окно 1.9)
            this.createBox(3.0, 1.1, wallThick, 0, baseY + 0.55, D / 2, this.materials.concreteWall);
            this.createBox(3.0, 1.0, wallThick, 0, baseY + 3.5, D / 2, this.materials.concreteWall);
        }

        // Боковые стены с окнами
        [-W / 2, W / 2].forEach(sideX => {
            this.createBox(wallThick, H, 6, sideX, baseY + H / 2, -7, this.materials.concreteWall);
            this.createBox(wallThick, H, 6, sideX, baseY + H / 2, 7, this.materials.concreteWall);
            this.createBox(wallThick, 1.1, 8, sideX, baseY + 0.55, 0, this.materials.concreteWall);
            this.createBox(wallThick, 1.0, 8, sideX, baseY + 3.5, 0, this.materials.concreteWall);
        });

        // Освещение подъезда и лестницы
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

        const leftRoomLight = new THREE.PointLight(0xffe6bd, 3.2, 18, 1.2);
        leftRoomLight.position.set(-7.5, baseY + H - 0.6, 2.0);
        this.scene.add(leftRoomLight);

        const rightRoomLight = new THREE.PointLight(0xffe6bd, 3.2, 18, 1.2);
        rightRoomLight.position.set(7.5, baseY + H - 0.6, 2.0);
        this.scene.add(rightRoomLight);

        // Стены между подъездом (X = -3 и X = +3) и квартирами:
        // Проём двери: Z от 2.0 до 3.8 (ширина 1.8, центр Z = 2.9), высота от baseY до baseY + 2.8
        [-3, 3].forEach((wallX, idx) => {
            // Задняя стена: Z от -10 до +2.0 (длина 12.0, центр Z = -4.0)
            this.createBox(wallThick, H, 12.0, wallX, baseY + H / 2, -4.0, this.materials.innerWall);
            // Передняя стена: Z от +3.8 до +10.0 (длина 6.2, центр Z = +6.9)
            this.createBox(wallThick, H, 6.2, wallX, baseY + H / 2, 6.9, this.materials.innerWall);
            // Перемычка над дверью: Z от 2.0 до 3.8 (длина 1.8, центр Z = 2.9), Y от baseY+2.8 до baseY+4.0 (высота 1.2, центр baseY+3.4)
            this.createBox(wallThick, 1.2, 1.8, wallX, baseY + 3.4, 2.9, this.materials.innerWall);

            // Дверь ровно в проёме (длина по Z = 1.78, высота = 2.78, центр Y = baseY + 1.39, Z = 2.9)
            const doorMesh = this.createBox(0.14, 2.78, 1.78, wallX, baseY + 1.39, 2.9, this.materials.door, true);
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
                        doorMesh.position.set(wallX + (wallX < 0 ? -0.82 : 0.82), baseY + 1.39, 2.05);
                        colliderRef.makeEmpty();
                    } else {
                        doorMesh.rotation.y = 0;
                        doorMesh.position.set(wallX, baseY + 1.39, 2.9);
                        colliderRef.setFromObject(doorMesh);
                    }
                }
            });
        });

        // Кровать и стол в Квартире №1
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
        // Лестница поднимается от startZ = -3.4 (высота baseY) до endZ = -8.4 (высота baseY + 4.0)
        // Задняя стена дома находится на Z = -10.0, поэтому остаётся безопасная площадка (Z от -8.4 до -9.8)
        const steps = 16;
        const startZ = -3.4;
        const endZ = -8.4;
        const totalSpanZ = startZ - endZ; // 5.0m
        const stepDepth = totalSpanZ / steps;
        const stepHeight = this.floorHeight / steps;

        for (let i = 0; i < steps; i++) {
            const progress = (i + 1) / steps;
            const topY = baseY + progress * this.floorHeight;
            const boxH = topY - baseY;
            const centerY = baseY + boxH / 2;
            const centerZ = startZ - (i + 0.5) * stepDepth;
            this.createBox(3.4, boxH, stepDepth + 0.02, 0, centerY, centerZ, this.materials.stairs, false);
        }

        // Наклонная поверхность подъёма (от startZ до endZ)
        this.walkableSurfaces.push({
            minX: -2.2,
            maxX: 2.2,
            minZ: endZ - 0.1,
            maxZ: startZ + 0.3,
            getY: (x, z) => {
                const progress = THREE.MathUtils.clamp((startZ - z) / totalSpanZ, 0, 1);
                return baseY + progress * this.floorHeight;
            }
        });

        // Верхняя лестничная площадка на уровне верхнего этажа (Z от -8.4 до -9.8)
        const upperY = baseY + this.floorHeight;
        this.createBox(4.4, 0.24, 1.4, 0, upperY - 0.12, -9.1, this.materials.floorTile, false);
        this.walkableSurfaces.push({
            minX: -2.5,
            maxX: 2.5,
            minZ: -9.8,
            maxZ: -8.4,
            getY: () => upperY
        });
    }

    buildRoof(roofY) {
        const slabThick = 0.24;
        this.createBox(this.buildingWidth + 0.6, slabThick, this.buildingDepth + 0.6, 0, roofY - slabThick / 2, 0, this.materials.concreteWall, false);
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
