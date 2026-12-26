import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzCheckboxModule } from 'ng-zorro-antd/checkbox';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzResultModule } from 'ng-zorro-antd/result';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { BRAND } from '../../core/brand';
import { PageHeroComponent } from '../../shared/page-hero';
import { I18nService, TranslatePipe } from '../../core/i18n';
import { WhatsappService } from '../../core/whatsapp.service';
import { TrackerService } from '../../core/analytics/tracker.service';
import { EnquiryService } from '../../core/enquiries/enquiry.service';

const BUDGETS = ['<250', '250-450', '450-700', '700-1000', '1000+', 'unsure'];
const TIMELINES = ['0-3', '3-6', '6-12', '12+', 'exploring'];

@Component({
  selector: 'app-contact',
  imports: [
    RouterLink,
    ReactiveFormsModule,
    NzButtonModule,
    NzCheckboxModule,
    NzFormModule,
    NzIconModule,
    NzInputModule,
    NzResultModule,
    NzSelectModule,
    PageHeroComponent,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contact.html',
  styleUrl: './contact.css',
})
export class ContactPage {
  private readonly fb = inject(FormBuilder);
  private readonly message = inject(NzMessageService);
  private readonly i18n = inject(I18nService);
  private readonly tracker = inject(TrackerService);
  private readonly enquiries = inject(EnquiryService);

  readonly whatsapp = inject(WhatsappService);
  readonly brand = BRAND;
  readonly submitting = signal(false);
  readonly sent = signal(false);

  /** Country, budget and timeline are useful but cost us submissions, so they
      sit behind a disclosure rather than in the main field set. */
  readonly moreOpen = signal(false);

  /** Field set specified in the developer brief's lead-form requirements. */
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    intendedUse: ['hybrid', [Validators.required]],
    message: [''],
    // optional detail
    phone: [''],
    country: [''],
    budget: [''],
    timeline: [''],
    consent: [false, [Validators.requiredTrue]],
    // people never see this one; only bots fill it in
    website: [''],
  });

  // nz-select renders finished strings, so these resolve here and follow the
  // switcher through the service's version signal
  readonly intendedUses = computed(() =>
    ['lifestyle', 'investment', 'hybrid', 'unsure'].map((value) => ({
      value,
      label: this.i18n.t(`contact.use.${value}`),
    })),
  );

  readonly budgets = computed(() =>
    BUDGETS.map((value, i) => ({
      value,
      label: this.i18n.t(`contact.budget${i + 1}`),
    })),
  );

  readonly timelines = computed(() =>
    TIMELINES.map((value, i) => ({
      value,
      label: this.i18n.t(`contact.timeline${i + 1}`),
    })),
  );

  async submit(): Promise<void> {
    if (this.submitting()) return;
    if (this.form.invalid) {
      Object.values(this.form.controls).forEach((c) => {
        c.markAsDirty();
        c.updateValueAndValidity({ onlySelf: true });
      });
      this.message.error(this.i18n.t('contact.error'));
      return;
    }

    this.submitting.set(true);
    const v = this.form.getRawValue();
    const say = (key: string) => this.i18n.english(key);
    const problem = await this.enquiries.send({
      kind: 'contact',
      name: v.name, email: v.email, phone: v.phone, message: v.message, website: v.website, plan: '',
      details: [
        { id: 'use', value: say(`contact.use.${v.intendedUse}`) },
        { id: 'country', value: v.country },
        { id: 'budget', value: v.budget && say(`contact.budget${BUDGETS.indexOf(v.budget) + 1}`) },
        { id: 'timeline', value: v.timeline && say(`contact.timeline${TIMELINES.indexOf(v.timeline) + 1}`) },
      ],
    });
    this.submitting.set(false);
    if (problem) {
      this.message.error(problem, { nzDuration: 8000 });
      return;
    }
    this.tracker.track('cta', { name: 'contact_submit', value: v.intendedUse });
    this.sent.set(true);
    this.message.success(this.i18n.t('contact.success'));
  }

  reset(): void {
    this.form.reset({ intendedUse: 'hybrid', consent: false });
    this.moreOpen.set(false);
    this.sent.set(false);
  }
}
