import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HomeService } from '../home.service';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { Router } from '@angular/router';
import { inject } from '@angular/core';

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

@Component({
  selector: 'app-home',
  standalone: true,                         // ✅ standalone component
    imports: [CommonModule, ButtonModule, CardModule],
  templateUrl: './home.html',
 styleUrls: ['./home.scss'] 
})
export class Home implements OnInit, AfterViewInit, OnDestroy {
  services: any[] = [];
  router = inject(Router);

    teamMembers = [
        {
            name: 'Ahmed Mostafa',
            title: 'executive',
            imageUrl: 'assets/images/team/ahmedpic.jpeg',
        },
        {
            name: 'Michael',
            title: 'executive',
            imageUrl: 'assets/images/team/michealpic.jpeg',
        },
        {
            name: 'Mohamed Essam',
            title: 'executive',
            imageUrl: 'assets/images/team/mohamedpic.jpeg',
        },
        {
            name: 'Habiba',
            title: 'executive',
            imageUrl: 'assets/images/team/habibapic.jpeg',
        },
    ];

    headlineText = '';
    private readonly headlinePhrases: string[] = [
        'Catching Hackers Before They Catch You',
        'Real-time Threat Visibility',
        'From Logs to Intelligence',
        'Detect • Correlate • Respond',
        'Defending Your Digital Hive',
    ];
    private typePhraseIndex = 0;
    private typeCharIndex = 0;
    private typeDeleting = false;
    private typeTimerId: number | null = null;

    @ViewChild('threeHost', { static: true })
    private threeHost!: ElementRef<HTMLDivElement>;

    private renderer?: THREE.WebGLRenderer;
    private scene?: THREE.Scene;
    private camera?: THREE.PerspectiveCamera;
    private hat?: THREE.Object3D;

    private rafId: number | null = null;
    private onResizeRef?: () => void;

    private screenX = 0;
    private screenY = 0;
    private desiredScreenX = 0;
    private desiredScreenY = 0;

    private setHatTargetForViewport(width: number, height: number): void {
        // Center horizontally. Push slightly lower on small screens so it doesn't sit on the headline.
        const yRatio = width < 700 ? 0.68 : 0.58;
        this.desiredScreenX = width * 0.5;
        this.desiredScreenY = height * yRatio;
    }

    constructor(private homeService: HomeService, private ngZone: NgZone) {}

  ngOnInit(): void {
    this.homeService.getHome().subscribe({
      next: (data) => {
        this.services = data.services || [];
      },
      error: (err) => console.error(err),
    });

    this.startTypewriter();
  }
    ngAfterViewInit(): void {
        if (typeof window === 'undefined') return;

        this.ngZone.runOutsideAngular(() => {
            this.ensureThreeRunning();
            this.tick();

            this.onResizeRef = () => this.handleResize();

            window.addEventListener('resize', this.onResizeRef, { passive: true });
        });
    }

    ngOnDestroy(): void {
        if (this.typeTimerId != null && typeof window !== 'undefined') {
            window.clearTimeout(this.typeTimerId);
            this.typeTimerId = null;
        }

        this.stopThreeLoop();

        if (typeof window !== 'undefined') {
            if (this.onResizeRef) window.removeEventListener('resize', this.onResizeRef);
        }

        this.destroyThree();
    }

    private startTypewriter(): void {
        if (typeof window === 'undefined') return;
        if (this.typeTimerId != null) {
            window.clearTimeout(this.typeTimerId);
            this.typeTimerId = null;
        }

        this.typePhraseIndex = 0;
        this.typeCharIndex = 0;
        this.typeDeleting = false;
        this.headlineText = '';

        this.stepTypewriter();
    }

    private stepTypewriter(): void {
        const phrase = this.headlinePhrases[this.typePhraseIndex] ?? '';
        const typingSpeed = 55;
        const deletingSpeed = 35;
        const pauseAfterTyped = 900;
        const pauseAfterDeleted = 320;

        if (!this.typeDeleting) {
            this.typeCharIndex = Math.min(phrase.length, this.typeCharIndex + 1);
            this.headlineText = phrase.slice(0, this.typeCharIndex);

            if (this.typeCharIndex >= phrase.length) {
                this.typeDeleting = true;
                this.typeTimerId = window.setTimeout(() => this.stepTypewriter(), pauseAfterTyped);
                return;
            }

            this.typeTimerId = window.setTimeout(() => this.stepTypewriter(), typingSpeed);
            return;
        }

        this.typeCharIndex = Math.max(0, this.typeCharIndex - 1);
        this.headlineText = phrase.slice(0, this.typeCharIndex);

        if (this.typeCharIndex <= 0) {
            this.typeDeleting = false;
            this.typePhraseIndex = (this.typePhraseIndex + 1) % this.headlinePhrases.length;
            this.typeTimerId = window.setTimeout(() => this.stepTypewriter(), pauseAfterDeleted);
            return;
        }

        this.typeTimerId = window.setTimeout(() => this.stepTypewriter(), deletingSpeed);
    }

goToSecurity(){
    this.router.navigate(['/security']);
}

    private stopThreeLoop(): void {
        if (this.rafId != null && typeof window !== 'undefined') {
            window.cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }

    private ensureThreeRunning(): void {
        // If returning to the page and the host lost its canvas/context, re-init.
        const host = this.threeHost?.nativeElement;
        const hasCanvas = !!host?.querySelector('canvas');
        if (!this.renderer || !this.scene || !this.camera || !hasCanvas) {
            this.destroyThree();
            this.initThree();
        }
    }

    private destroyThree(): void {
        const host = this.threeHost?.nativeElement;

        try {
            if (this.hat) {
                this.hat.traverse((obj: any) => {
                    const mesh = obj as THREE.Mesh;
                    if (mesh?.isMesh) {
                        const anyMesh = mesh as any;
                        if (anyMesh.geometry?.dispose) anyMesh.geometry.dispose();
                        const mat = anyMesh.material;
                        if (Array.isArray(mat)) {
                            mat.forEach((m) => m?.dispose?.());
                        } else {
                            mat?.dispose?.();
                        }
                    }
                });
            }
        } catch {
            // ignore
        }

        try {
            this.scene?.clear();
        } catch {
            // ignore
        }

        try {
            this.renderer?.renderLists?.dispose?.();
            this.renderer?.dispose();
            (this.renderer as any)?.forceContextLoss?.();
        } catch {
            // ignore
        }

        try {
            if (host) host.replaceChildren();
        } catch {
            // ignore
        }

        this.renderer = undefined;
        this.scene = undefined;
        this.camera = undefined;
        this.hat = undefined;
    }

    private initThree(): void {
        const host = this.threeHost?.nativeElement;
        if (!host) return;

        const width = window.innerWidth;
        const height = window.innerHeight;

        const camera = new THREE.PerspectiveCamera(10, width / height, 0.1, 1000);
        camera.position.z = 13;

        const scene = new THREE.Scene();

        const ambient = new THREE.AmbientLight(0xffffff, 0.9);
        scene.add(ambient);

        const key = new THREE.DirectionalLight(0xbff8ff, 1.1);
        key.position.set(2.5, 3.0, 6.0);
        scene.add(key);

        const rim = new THREE.DirectionalLight(0x23f5ff, 0.6);
        rim.position.set(-3.0, 1.0, 2.0);
        scene.add(rim);

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        renderer.setClearColor(0x000000, 0);

        // Ensure host is empty, then mount canvas
        host.replaceChildren(renderer.domElement);

        // Load GLB from Angular assets
        const loader = new GLTFLoader();
        loader.load(
            'assets/3dmodels/hackerhat.glb',
            (gltf: any) => {
                const rawHat = gltf.scene as THREE.Object3D;
                rawHat.traverse((obj: any) => {
                    const mesh = obj as THREE.Mesh;
                    if (mesh.isMesh) {
                        mesh.castShadow = false;
                        mesh.receiveShadow = false;
                    }
                });

                // Center pivot so screen-space movement feels correct
                const box = new THREE.Box3().setFromObject(rawHat);
                const center = box.getCenter(new THREE.Vector3());
                rawHat.position.sub(center);

                const pivot = new THREE.Group();
                pivot.add(rawHat);
                pivot.scale.setScalar(0.65);
                pivot.position.set(0, 0, 0);
                scene.add(pivot);
                this.hat = pivot;
            },
            undefined,
            (err: unknown) => {
                console.error('Failed to load hackerhat.glb', err);
            }
        );

        this.camera = camera;
        this.scene = scene;
        this.renderer = renderer;

        // Centered on-screen position
        this.setHatTargetForViewport(width, height);
        this.screenX = this.desiredScreenX;
        this.screenY = this.desiredScreenY;
    }

    private handleResize(): void {
        if (!this.renderer || !this.camera) return;
        const width = window.innerWidth;
        const height = window.innerHeight;
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

        // Keep the hat centered after resize/orientation changes
        this.setHatTargetForViewport(width, height);
    }

    private tick = (): void => {
        this.rafId = window.requestAnimationFrame(this.tick);

        const renderer = this.renderer;
        const scene = this.scene;
        const camera = this.camera;
        if (!renderer || !scene || !camera) return;

        const t = performance.now() * 0.001;

        // Smoothly follow the desired screen target (MUCH faster follow)
        const follow = 0.25;
        this.screenX += (this.desiredScreenX - this.screenX) * follow;
        this.screenY += (this.desiredScreenY - this.screenY) * follow;

        if (this.hat) {
            // Convert screen pixel -> world position on z=0 plane
            const width = window.innerWidth || 1;
            const height = window.innerHeight || 1;

            // Responsive scale (smaller on mobile)
            const scale = width < 480 ? 0.42 : width < 768 ? 0.52 : 0.65;
            this.hat.scale.setScalar(scale);

            const ndcX = (this.screenX / width) * 2 - 1;
            const ndcY = -((this.screenY / height) * 2 - 1);

            const dist = camera.position.z;
            const vFov = THREE.MathUtils.degToRad(camera.fov);
            const halfH = Math.tan(vFov / 2) * dist;
            const halfW = halfH * camera.aspect;

            const baseX = ndcX * halfW;
            const baseY = ndcY * halfH;

            const floatY = Math.sin(t * 1.25) * 0.08;
            const bobX = Math.sin(t * 0.65) * 0.03;

            this.hat.position.set(baseX + bobX, baseY + floatY, 0);
            this.hat.rotation.y = t * 0.9;
            this.hat.rotation.x = Math.sin(t * 0.35) * 0.08;
            this.hat.rotation.z = Math.sin(t * 0.55) * 0.06;
        }

        renderer.render(scene, camera);
    };








}
