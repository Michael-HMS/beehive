import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HomeService } from '../home.service';
import { OrganizationChartModule } from 'primeng/organizationchart';
import { TreeNode } from 'primeng/api';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { Router } from '@angular/router';
import { inject } from '@angular/core';
import { filter, Subscription } from 'rxjs';

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

@Component({
  selector: 'app-home',
  standalone: true,                         // ✅ standalone component
  imports: [CommonModule, OrganizationChartModule, ButtonModule, CardModule],
  templateUrl: './home.html',
 styleUrls: ['./home.scss'] 
})
export class Home implements OnInit, AfterViewInit, OnDestroy {
  services: any[] = [];
  router = inject(Router);

    private routerSub?: Subscription;

    @ViewChild('threeHost', { static: true })
    private threeHost!: ElementRef<HTMLDivElement>;

    @ViewChild('heroSection', { static: true })
    private heroSection!: ElementRef<HTMLElement>;

    @ViewChild('teamSection', { static: true })
    private teamSection!: ElementRef<HTMLElement>;

    @ViewChild('servicesSection', { static: true })
    private servicesSection!: ElementRef<HTMLElement>;

    private renderer?: THREE.WebGLRenderer;
    private scene?: THREE.Scene;
    private camera?: THREE.PerspectiveCamera;
    private hat?: THREE.Object3D;

    private rafId: number | null = null;
    private onResizeRef?: () => void;
    private onScrollRef?: () => void;

    private screenX = 0;
    private screenY = 0;
    private desiredScreenX = 0;
    private desiredScreenY = 0;
    private currentAnchor: 'hero' | 'team' | 'services' = 'hero';

    constructor(private homeService: HomeService, private ngZone: NgZone) {}

  ngOnInit(): void {
    this.homeService.getHome().subscribe({
      next: (data) => {
        this.services = data.services || [];

                // Services render affects layout; re-evaluate targets next frame.
                if (typeof window !== 'undefined') {
                    window.requestAnimationFrame(() => this.updateDesiredAnchor());
                }
      },
      error: (err) => console.error(err),
    });

        // If Angular ever reuses the component instance, ensure the renderer resumes on return.
        this.routerSub = this.router.events
            .pipe(filter((e): e is any => (e as any)?.constructor?.name === 'NavigationEnd'))
            .subscribe((e: any) => {
                const url = String(e.urlAfterRedirects ?? e.url ?? '');
                if (url.startsWith('/home')) {
                    this.ngZone.runOutsideAngular(() => {
                        this.ensureThreeRunning();
                        this.updateDesiredAnchor();
                    });
                } else {
                    this.stopThreeLoop();
                }
            });
  }
    ngAfterViewInit(): void {
        if (typeof window === 'undefined') return;

        this.ngZone.runOutsideAngular(() => {
            this.ensureThreeRunning();
            this.updateDesiredAnchor();
            this.tick();

            this.onResizeRef = () => this.handleResize();
            this.onScrollRef = () => this.updateDesiredAnchor();

            window.addEventListener('resize', this.onResizeRef, { passive: true });
            window.addEventListener('scroll', this.onScrollRef, { passive: true });
        });
    }

    ngOnDestroy(): void {
        this.routerSub?.unsubscribe();
        this.routerSub = undefined;

        this.stopThreeLoop();

        if (typeof window !== 'undefined') {
            if (this.onResizeRef) window.removeEventListener('resize', this.onResizeRef);
            if (this.onScrollRef) window.removeEventListener('scroll', this.onScrollRef);
        }

        this.destroyThree();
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

        // Start from hero-ish position
        const start = this.getHeroTarget();
        this.screenX = this.desiredScreenX = start.x;
        this.screenY = this.desiredScreenY = start.y;
    }

    private handleResize(): void {
        if (!this.renderer || !this.camera) return;
        const width = window.innerWidth;
        const height = window.innerHeight;
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    }

    private updateDesiredAnchor(): void {
        if (typeof window === 'undefined') return;
        const scrollY = window.scrollY || 0;
        const vh = window.innerHeight || 1;
        const vw = window.innerWidth || 1;

        const teamAbsTop = this.getAbsTop(this.teamSection?.nativeElement);
        const servicesAbsTop = this.getAbsTop(this.servicesSection?.nativeElement);

        const teamTrigger = Math.max(0, teamAbsTop - vh * 0.55);
        const servicesTrigger = Math.max(0, servicesAbsTop - vh * 0.55);

        // Fixed viewport targets: hero (center) → team (left) → services (right)
        const heroPt = this.getHeroTarget();
        const teamPt = { x: vw * 0.16, y: vh * 0.45 };
        const servicesPt = { x: vw * 0.84, y: vh * 0.45 };

        const ease = (t: number) => t * t * (3 - 2 * t);
        const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
        const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

        // Phase A: Hero → Team (scroll from 0 to teamTrigger)
        if (scrollY < teamTrigger) {
            this.currentAnchor = 'hero';
            const t = clamp01(scrollY / Math.max(1, teamTrigger));
            const k = ease(t);
            this.desiredScreenX = lerp(heroPt.x, teamPt.x, k);
            this.desiredScreenY = lerp(heroPt.y, teamPt.y, k);
            return;
        }

        // Phase B: Hold at Team(left) while in Team section
        if (scrollY < servicesTrigger) {
            this.currentAnchor = 'team';
            this.desiredScreenX = teamPt.x;
            this.desiredScreenY = teamPt.y;
            console.log('TEAM PHASE: scrollY=', scrollY, 'teamTrigger=', teamTrigger, 'servicesTrigger=', servicesTrigger, 'desiredX=', this.desiredScreenX);
            return;
        }

        // Phase C: Team(left) → Services(right) during Services scroll
        this.currentAnchor = 'services';
        const servicesDuration = vh * 1.2;
        const t = clamp01((scrollY - servicesTrigger) / servicesDuration);
        const k = ease(t);
        this.desiredScreenX = lerp(teamPt.x, servicesPt.x, k);
        this.desiredScreenY = lerp(teamPt.y, servicesPt.y, k);
        console.log('SERVICES PHASE: scrollY=', scrollY, 'desiredX=', this.desiredScreenX, 't=', t);
    }

    private getHeroTarget(): { x: number; y: number } {
        const hero = this.heroSection?.nativeElement;
        const vw = window.innerWidth || 1;
        const vh = window.innerHeight || 1;
        if (!hero) return { x: vw * 0.70, y: vh * 0.58 };
        const r = hero.getBoundingClientRect();
        const x = r.left + r.width * 0.70;
        const y = r.top + r.height * 0.58;
        return { x: Math.max(vw * 0.10, Math.min(vw * 0.90, x)), y: Math.max(vh * 0.18, Math.min(vh * 0.78, y)) };
    }

    private getSectionVerticalCenter(el: HTMLElement | null | undefined): number {
        const vh = window.innerHeight || 1;
        if (!el) return vh * 0.5;
        const r = el.getBoundingClientRect();
        const centerY = r.top + r.height * 0.5;
        return Math.max(vh * 0.2, Math.min(vh * 0.8, centerY));
    }

    private getElementCenter(el?: HTMLElement | null): { x: number; y: number } {
        if (!el) return { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
    }

    private getAbsTop(el?: HTMLElement | null): number {
        if (!el) return 0;
        const r = el.getBoundingClientRect();
        return r.top + (window.scrollY || 0);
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








 data: TreeNode[] = [
        {
          expanded: true,
 
            
            
            children: [
                {
                    expanded: true,
                    type: 'person',
                    styleClass: 'my-node child',
                    data: {
                        image: 'https://primefaces.org/cdn/primeng/images/demo/avatar/stephenshaw.png',
                        name: 'Ahmed Mostafa',
                        title: 'executive',
                    },
                    children: [
                        {
                            //child of the first child
                        },
                        {
                            //child of the first child
                        },
                    ],
                },

                { 
                   expanded: true,
            type: 'person',
            styleClass: 'my-node child',
            data: {
                image: 'assets/images/pp.jpg',
                name: 'Michael ',
                title: 'executive',
            },

              children: [
                        {
                            //child of the second child
                        },
                        {
                            //child of the second child
                        },
                    ],


          },


           { 
                   expanded: true,
            type: 'person',
            styleClass: 'my-node child',
            data: {
                image: 'assets/images/pp.jpg',
                name: 'Mohamed Essam',
                title: 'executive',
            },

              children: [
                        {
                            //child of the third child
                        },
                        {
                            //child of the third child
                        },
                    ],


          },
                {
                    expanded: true,
                    type: 'person',
                    styleClass: 'my-node child',
                    data: {
                         image: 'https://primefaces.org/cdn/primeng/images/demo/avatar/annafali.png',
                        name: 'Habiba',
                        title: 'executive',
                    },
                    children: [
                        {
                          //child of the fourth child
                        },
                        {
                         //second child of the fourth child
                        },
                    ],
                },




            ],
        },
    ];



}
