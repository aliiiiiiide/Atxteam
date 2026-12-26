import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Clapperboard,
  Globe,
  Loader2,
  Smartphone,
} from 'lucide-react';
import type { ServiceType } from '../types/portal';
import {
  SERVICE_DEFINITIONS,
  formatInputWithCommas,
  formatToman,
  getServiceDefinition,
  parsePriceValue,
  sanitizePriceInput,
  validateOrderInput,
} from '../utils/authLogic';

interface ServicesViewProps {
  onCreateOrder: (payload: {
    serviceType: ServiceType;
    projectType: string;
    details: string;
    proposedPrice: number;
    proposedDuration: string;
  }) => Promise<void>;
}

const SERVICE_ICONS: Record<ServiceType, typeof Bot> = {
  bot: Bot,
  website: Globe,
  app: Smartphone,
  media: Clapperboard,
};

export function ServicesView({ onCreateOrder }: ServicesViewProps) {
  const [selectedService, setSelectedService] = useState<ServiceType | null>(null);
  const [projectType, setProjectType] = useState('');
  const [details, setDetails] = useState('');
  const [priceRaw, setPriceRaw] = useState('');
  const [proposedDuration, setProposedDuration] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const activeDef = selectedService ? getServiceDefinition(selectedService) : null;
  const parsedPrice = parsePriceValue(priceRaw);

  function selectService(serviceType: ServiceType) {
    setSelectedService(serviceType);
    setProjectType('');
    setDetails('');
    setPriceRaw('');
    setProposedDuration('');
    setError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!selectedService) {
      return;
    }
    setError(null);

    const validationError = validateOrderInput({
      projectType,
      details,
      priceRaw,
      proposedDuration,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    const numericPrice = parsePriceValue(priceRaw);
    if (numericPrice === null) {
      setError('قیمت پیشنهادی معتبر وارد کنید.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateOrder({
        serviceType: selectedService,
        projectType: projectType.trim(),
        details: details.trim(),
        proposedPrice: numericPrice,
        proposedDuration: proposedDuration.trim(),
      });
      setSelectedService(null);
      setProjectType('');
      setDetails('');
      setPriceRaw('');
      setProposedDuration('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت سفارش انجام نشد.');
    } finally {
      setSubmitting(false);
    }
  }

  if (activeDef) {
    const ActiveIcon = SERVICE_ICONS[activeDef.id];
    return (
      <section className="mx-auto max-w-2xl panel-enter">
        <button
          type="button"
          onClick={() => {
            setSelectedService(null);
            setError(null);
          }}
          className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>بازگشت به لیست خدمات</span>
        </button>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="mb-6 flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#eff6ff] text-[#1d4ed8]">
              <ActiveIcon className="h-5 w-5" strokeWidth={1.8} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">{activeDef.title}</h1>
              <p className="mt-1 text-sm text-slate-500">{activeDef.subtitle}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="order-project-type" className="block text-sm font-medium text-slate-800">
                {activeDef.promptLabel}
              </label>
              <input
                id="order-project-type"
                type="text"
                placeholder={activeDef.promptPlaceholder}
                value={projectType}
                onChange={(event) => {
                  setProjectType(event.target.value);
                  if (error) {
                    setError(null);
                  }
                }}
                disabled={submitting}
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-[#1d4ed8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 disabled:opacity-60"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="order-details" className="block text-sm font-medium text-slate-800">
                جزئیات دقیق سفارش
              </label>
              <textarea
                id="order-details"
                rows={4}
                placeholder={activeDef.detailsPlaceholder}
                value={details}
                onChange={(event) => {
                  setDetails(event.target.value);
                  if (error) {
                    setError(null);
                  }
                }}
                disabled={submitting}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm leading-6 text-slate-900 placeholder:text-slate-400 transition-all focus:border-[#1d4ed8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="order-price" className="block text-sm font-medium text-slate-800">
                    قیمت پیشنهادی (تومان)
                  </label>
                  {parsedPrice !== null && parsedPrice > 0 && (
                    <span className="text-xs text-slate-500 tabular-nums">
                      {formatToman(parsedPrice)}
                    </span>
                  )}
                </div>
                <input
                  id="order-price"
                  type="text"
                  dir="ltr"
                  inputMode="numeric"
                  placeholder="5,000,000"
                  value={formatInputWithCommas(priceRaw)}
                  onChange={(event) => {
                    setPriceRaw(sanitizePriceInput(event.target.value));
                    if (error) {
                      setError(null);
                    }
                  }}
                  disabled={submitting}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 transition-all focus:border-[#1d4ed8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 disabled:opacity-60"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="order-duration" className="block text-sm font-medium text-slate-800">
                  مدت زمان پیشنهادی
                </label>
                <input
                  id="order-duration"
                  type="text"
                  placeholder={activeDef.durationPlaceholder}
                  value={proposedDuration}
                  onChange={(event) => {
                    setProposedDuration(event.target.value);
                    if (error) {
                      setError(null);
                    }
                  }}
                  disabled={submitting}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-[#1d4ed8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 disabled:opacity-60"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1d4ed8] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1e40af] disabled:opacity-60 whitespace-nowrap"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>در حال ثبت سفارش...</span>
                </>
              ) : (
                <span>ثبت و ارسال سفارش</span>
              )}
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-8 panel-enter">
      <div className="space-y-2 max-w-3xl">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
          ثبت سفارش خدمات تیم ای تی اکس
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-7">
          خدمت مورد نظر خود را انتخاب کنید تا نوع پروژه، جزئیات، قیمت و مدت زمان پیشنهادی را برای تیم ارسال کنید.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
        {SERVICE_DEFINITIONS.map((service) => {
          const Icon = SERVICE_ICONS[service.id];
          return (
            <button
              key={service.id}
              type="button"
              onClick={() => selectService(service.id)}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 text-right shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:border-[#1d4ed8]/45 hover:shadow-[0_8px_24px_rgba(15,23,42,0.05)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d4ed8]"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <h2 className="text-lg font-bold text-slate-900 group-hover:text-[#1d4ed8] transition-colors">
                    {service.title}
                  </h2>
                  <p className="text-sm text-slate-500 leading-6">
                    {service.subtitle}
                  </p>
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition-colors group-hover:bg-[#eff6ff] group-hover:text-[#1d4ed8]">
                  <Icon className="h-5 w-5" strokeWidth={1.8} />
                </div>
              </div>
              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-medium text-[#1d4ed8]">
                <span>شروع ثبت سفارش</span>
                <span aria-hidden="true">←</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
