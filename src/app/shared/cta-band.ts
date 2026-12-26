import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { TranslatePipe } from '../core/i18n';
import { RevealDirective } from './reveal.directive';

@Component({
  selector: 'app-cta-band',
  imports: [RouterLink, NzButtonModule, NzIconModule, RevealDirective, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="cta">
      <div class="container inner" appReveal>
        <p class="eyebrow">{{ eyebrow() | t }}</p>
        <h2 class="display">{{ heading() | t }}</h2>
        <p class="lede">{{ lede() | t }}</p>
        <div class="actions">
          <a nz-button nzType="primary" nzSize="large" routerLink="/contact">
            {{ primaryLabel() | t }}
            <nz-icon nzType="arrow-right" />
          </a>
          <a nz-button nzSize="large" nzGhost routerLink="/projects">{{ 'cta.browseProjects' | t }}</a>
        </div>
        <p class="reassure">
          <span><nz-icon nzType="check" /> {{ 'cta.reassure1' | t }}</span>
          <span><nz-icon nzType="check" /> {{ 'cta.reassure2' | t }}</span>
        </p>
      </div>
    </section>
  `,
  styles: [
    `
      :host { display: block; }

      .cta {
        background: var(--bg-deep);
        color: #fff;
        padding-block: 64px;
        position: relative;
        overflow: hidden;
      }
      @media (min-width: 768px) { .cta { padding-block: 104px; } }

      .cta::after {
        content: '';
        position: absolute;
        width: 520px;
        height: 520px;
        right: -180px;
        top: -220px;
        border-radius: 50%;
        background: radial-gradient(circle, color-mix(in srgb, var(--brand) 42%, transparent), transparent 68%);
        pointer-events: none;
      }

      /* the block keeps the container's left edge; only the measure narrows */
      .inner { position: relative; }
      .inner > * { max-width: 760px; }
      .display { color: #fff; }
      .eyebrow { color: rgba(255, 255, 255, .55); }
      .lede { color: rgba(255, 255, 255, .74); }

      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        margin-top: 30px;
      }
      .actions a { min-width: 190px; justify-content: center; }

      .reassure {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 22px;
        margin: 22px 0 0;
        font-size: 13px;
        color: rgba(255, 255, 255, .66);
      }
      /* the lifted green: this band is charcoal in both themes */
      .reassure nz-icon { margin-inline-end: 5px; color: #46c3ad; }
    `,
  ],
})
/** Every input is a translation key, including the defaults. */
export class CtaBandComponent {
  readonly eyebrow = input('ctaBand.default.eyebrow');
  readonly heading = input('ctaBand.default.heading');
  readonly lede = input('ctaBand.default.lede');
  readonly primaryLabel = input('cta.primary');
}
