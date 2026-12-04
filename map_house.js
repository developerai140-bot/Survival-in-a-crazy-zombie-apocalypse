import * as THREE from 'three';

/**
 * Генератор 3D-карты: Многоэтажный жилой дом (Локация 1)
 * Включает:
 * - 3 жилых этажа + крыша
 * - Подъезд с лестничными пролётами (пандусы-ступеньки для плавного подъёма)
 * - Квартиры на каждом этаже с дверями, окнами, мебелью и точками спавна лута
 * - Коллайдеры стен и полов для физики игрока
 */
export class MultiStoryHouseMap {
    constructor(scene) {
        this.scene = scene;
        this.colliders = [];      // Боксы для столкновений (стены, мебель)
        this.walkableSurfaces = []; // Полы и лестницы для определения высоты Y
        this.interactables = [];  // Двери, ящики с лутом, сюжетные записки

        // Параметры здания
        this.floorsCount = 3;
        this.floorHeight = 4.0;
        this.buildingWidth = 24;  // по оси X (-12 .. +12)
        this.buildingDepth = 20;  // по оси Z (-10 .. +10)

        this.initMaterials();
    }

    initMaterials() {
        this.materials = {
            concreteWall: new THREE.MeshStandardMaterial({
                color: 0x55595c,
                roughness: 0.9,
                metalness: 0.05
            }),
            innerWall: new THREE.MeshStandardMaterial({
                color: 0x6e6a63,
                roughness: 0.85
            }),
            floorTile: new THREE.MeshStandardMaterial({
                color: 0x3b3835,
                roughness: 0.8
            }),
            woodFloor: new THREE.MeshStandardMaterial({
                color: 0x5c4028,
                roughness: 0.75
            }),
            stairs: new THREE.MeshStandardMaterial({
                color: 0x484b4d,
                roughness: 0.95
            }),
            door: new THREE.MeshStandardMaterial({
                color: 0x4a2c18,
                roughness: 0.6
            }),
            metalBarricade: new THREE.MeshStandardMaterial({
                color: 0x2c3e50,
                roughness: 0.4,
                metalness: 0.7
            }),
            lootCrate: new THREE.MeshStandardMaterial({
                color: 0x2e5a36,
                roughness: 0.5
            }),
            storyNote: new THREE.MeshStandardMaterial({
                color: 0xf1c40f,
                emissive: 0x554400,
                roughness: 0.3
            }),
            outsideGround: new THREE.MeshStandardMaterial({
                color: 0x1d241e,
                roughness: 1.0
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

        // Крыша (технический этаж / выход на крышу)
        this.buildRoof(this.floorsCount * this.floorHeight);

        return {
            colliders: this.colliders,
            walkableSurfaces: this.walkableSurfaces,
            interactables: this.interactables
        };
    }

    buildEnvironment() {
        // Земля вокруг дома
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

        // Атмосферный туман и лунный свет снаружи
        this.scene.fog = new THREE.FogExp2(0x090b10, 0.025);

        const ambientLight = new THREE.AmbientLight(0x283040, 0.55);
        this.scene.add(ambientLight);

        const moonLight = new THREE.DirectionalLight(0x6c85bd, 0.8);
        moonLight.position.set(30, 50, 25);
        moonLight.castShadow = true;
        moonLight.shadow.mapSize.width = 2048;
        moonLight.shadow.mapSize.height = 2048;
        this.scene.add(moonLight);
    }

    createBox(w, h, d, x, y, z, material, isCollider = true, castShadow = true) {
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

        // Пол этажа (оставляем проём для лестничной клетки в центре-сзади: X от -3 до 3, Z от -9.5 до -3.5)
        // Левая часть пола
        this.createBox(9, 0.3, D, -7.5, baseY - 0.15, 0, this.materials.woodFloor, false, false);
        // Правая часть пола
        this.createBox(9, 0.3, D, 7.5, baseY - 0.15, 0, this.materials.woodFloor, false, false);
        // Центральный коридор / холл (спереди от лестницы)
        this.createBox(6, 0.3, 13.5, 0, baseY - 0.15, 3.25, this.materials.floorTile, false, false);

        // Регистрация поверхностей ходьбы для этого этажа
        this.walkableSurfaces.push(
            { minX: -12, maxX: -3, minZ: -10, maxZ: 10, getY: () => baseY },
            { minX: 3, maxX: 12, minZ: -10, maxZ: 10, getY: () => baseY },
            { minX: -3, maxX: 3, minZ: -3.5, maxZ: 10, getY: () => baseY }
        );

        // Наружные стены
        // Задняя стена (Z = -10)
        this.createBox(W, H, wallThick, 0, baseY + H / 2, -D / 2, this.materials.concreteWall);

        // Передняя стена (Z = +10) — на 1-м этаже делаем главный вход в подъезд (проём по центру)
        if (floor === 0) {
            this.createBox(10.5, H, wallThick, -6.75, baseY + H / 2, D / 2, this.materials.concreteWall);
            this.createBox(10.5, H, wallThick, 6.75, baseY + H / 2, D / 2, this.materials.concreteWall);
            this.createBox(3.0, 1.2, wallThick, 0, baseY + H - 0.6, D / 2, this.materials.concreteWall);
        } else {
            // На верхних этажах окно-балкон в подъезде
            this.createBox(10.5, H, wallThick, -6.75, baseY + H / 2, D / 2, this.materials.concreteWall);
            this.createBox(10.5, H, wallThick, 6.75, baseY + H / 2, D / 2, this.materials.concreteWall);
            this.createBox(3.0, 1.1, wallThick, 0, baseY + 0.55, D / 2, this.materials.concreteWall);
            this.createBox(3.0, 1.0, wallThick, 0, baseY + H - 0.5, D / 2, this.materials.concreteWall);
        }

        // Боковые стены с оконными проёмами
        [-W / 2, W / 2].forEach(sideX => {
            this.createBox(wallThick, H, 6, sideX, baseY + H / 2, -7, this.materials.concreteWall);
            this.createBox(wallThick, H, 6, sideX, baseY + H / 2, 7, this.materials.concreteWall);
            // Подоконник и перемычка окна в центре боковой стены
            this.createBox(wallThick, 1.1, 8, sideX, baseY + 0.55, 0, this.materials.concreteWall);
            this.createBox(wallThick, 1.0, 8, sideX, baseY + H - 0.5, 0, this.materials.concreteWall);
        });

        // Тусклая аварийная лампа в подъезде на каждом этаже
        const bulbLight = new THREE.PointLight(floor === 0 ? 0xffaa55 : 0x99bbff, 1.4, 14);
        bulbLight.position.set(0, baseY + H - 0.4, 2);
        this.scene.add(bulbLight);
    }

    buildApartments(floor, baseY) {
        const H = this.floorHeight;
        const wallThick = 0.25;

        // Стены, отделяющие подъезд (X = -3 и X = +3) от левой и правой квартир, с дверными проёмами
        [-3, 3].forEach((wallX, idx) => {
            // Задняя секция стены
            this.createBox(wallThick, H, 12, wallX, baseY + H / 2, -4, this.materials.innerWall);
            // Передняя секция стены
            this.createBox(wallThick, H, 6.2, wallX, baseY + H / 2, 6.9, this.materials.innerWall);
            // Перемычка над дверью (проём Z от 2.0 до 3.8)
            this.createBox(wallThick, 1.2, 1.8, wallX, baseY + H - 0.6, 2.9, this.materials.innerWall);

            // Интерактивная дверь в квартиру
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
                        colliderRef.makeEmpty(); // Убираем коллизию при открытии
                    } else {
                        doorMesh.rotation.y = 0;
                        doorMesh.position.x = wallX;
                        doorMesh.position.z = 2.9;
                        colliderRef.setFromObject(doorMesh);
                    }
                }
            });
        });

        // Интерьер квартир: перегородки, столы, ящики с лутом и сюжетная записка на 3-м этаже
        // Левая квартира: стол и ящик припасов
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

        // Правая квартира: шкаф и стартовая/сюжетная записка
        this.createBox(1.0, 2.2, 2.4, 10.8, baseY + 1.1, -5, this.materials.door);

        if (floor === 2) {
            // Сюжетная рация / дневник выжившего на 3-м этаже (начало сюжета!)
            const noteMesh = this.createBox(0.5, 0.15, 0.4, 9.0, baseY + 0.9, 6.0, this.materials.storyNote, false);
            this.createBox(1.8, 0.8, 1.2, 9.0, baseY + 0.4, 6.0, this.materials.door); // Стол под рацией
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
        // Лестничный пролёт в задней части подъезда (X: -2.8 .. +2.8, Z: -9.5 .. -3.5)
        // Делаем плавный наклонный пандус со ступенями для удобного подъёма без застревания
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

        // Регистрируем наклонную поверхность для плавной физики игрока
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

        // Переходная площадка наверху лестницы
        this.createBox(5.6, 0.3, 1.5, 0, baseY + this.floorHeight - 0.15, -9.2, this.materials.floorTile, false);
        this.walkableSurfaces.push({
            minX: -2.8, maxX: 2.8,
            minZ: -10.0, maxZ: -8.5,
            getY: () => baseY + this.floorHeight
        });
    }

    buildRoof(roofY) {
        // Перекрытие крыши
        this.createBox(this.buildingWidth + 0.6, 0.4, this.buildingDepth + 0.6, 0, roofY - 0.2, 0, this.materials.concreteWall, false);
        this.walkableSurfaces.push({
            minX: -12, maxX: 12,
            minZ: -10, maxZ: 10,
            getY: () => roofY
        });

        // Парапет по краям крыши
        const pH = 1.1;
        this.createBox(this.buildingWidth, pH, 0.3, 0, roofY + pH / 2, -10, this.materials.concreteWall);
        this.createBox(this.buildingWidth, pH, 0.3, 0, roofY + pH / 2, 10, this.materials.concreteWall);
        this.createBox(0.3, pH, this.buildingDepth, -12, roofY + pH / 2, 0, this.materials.concreteWall);
        this.createBox(0.3, pH, this.buildingDepth, 12, roofY + pH / 2, 0, this.materials.concreteWall);
    }
}
