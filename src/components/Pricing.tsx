import React from 'react';
import { Box, Check, Zap, Sparkles, Shield } from 'lucide-react';

interface PricingProps {
  onOpenWorkspaceModal: () => void;
}

export const Pricing: React.FC<PricingProps> = ({ onOpenWorkspaceModal }) => {
  const plans = [
    {
      name: 'Basic',
      price: 'Rp 150.000',
      period: 'per bulan',
      desc: 'Ideal untuk kreator pemula yang ingin mulai membuat storyboard video otomatis.',
      features: [
        '50.000 Kredit Bulanan',
        'Ai Director Drama',
        'Brainstorming Chat LLM tak terbatas',
        'Kamera lanjutan & Mechanical Arm',
      ],
      highlight: false,
    },
    {
      name: 'Pro',
      price: 'Rp 450.000',
      period: 'per bulan',
      desc: 'Solusi profesional untuk microdrama dengan durasi lebih panjang dan kontrol penuh.',
      features: [
        '150.000 Kredit Bulanan',
        'Presets Ligthing',
        'Ai Director Drama',
        'Pilihan Mesin Pembuat (Video,Scripting,Gambar)',
        'Brainstorming Chat LLM tak terbatas',
        'Kamera lanjutan & Mechanical Arm',
        'Antrian Prioritas',
      ],
      highlight: true,
    },
    {
      name: 'Ultra',
      price: 'Rp 1.250.000',
      period: 'per bulan',
      desc: 'Performa tak terbatas untuk studio produksi dan agensi kreator konten profesional.',
      features: [
        '500.000 Kredit Bulanan',
        'Presets Lighting',
        'Ai Director Drama & Storytelling',
        'TTS Frontier Model',
        'Pilihan Mesin Pembuat (Video,Scripting,Gambar)',
        'Brainstorming Chat LLM tak terbatas',
        'Kamera lanjutan & Mechanical Arm',
        'Dedicated API endpoint & support',
        'Prioritas tertinggi tanpa antrean',
      ],
      highlight: false,
    },
  ];

  return (
    <main className="flex-1 h-screen bg-[#FFFFFF] flex flex-col relative overflow-hidden">
      <div className="h-14 px-6 flex items-center justify-between border-b border-[#ECECEC]/60 bg-white z-10 shrink-0">
        <h1 className="text-sm font-semibold text-[#171717]">Vidoo Pricing</h1>
        <button
          onClick={onOpenWorkspaceModal}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#E5E7EB] text-[#374151] hover:bg-[#F9F9F8] hover:border-[#D1D5DB] text-xs font-medium transition-all shadow-2xs"
        >
          <Box size={14} className="text-[#6B7280]" />
          Workspace
        </button>
      </div>
      <main className="flex-1 overflow-y-auto px-6 pt-8 pb-16 max-w-6xl mx-auto w-full space-y-8 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden flex flex-col items-center">
        <div className="space-y-2 text-center max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3F4F6] text-xs font-medium text-[#171717]">
            {/* <Sparkles size={13} className="text-[#F97316]" /> */}
            <span>Pilih Paket Vidoo Anda</span>
          </div>
          {/* <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[#171717]">
            Harga Bersaing
          </h2> */}
          <p className="text-xs text-[#6B7280]">
            Tingkatkan produktivitas pembuatan storyboard microdrama dan prompt video Anda dengan fitur kelas profesional.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full pt-4">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-3xl p-6 flex flex-col justify-between border transition-all ${
                plan.highlight
                  ? 'border-[#171717] bg-white shadow-xl relative ring-2 ring-[#171717]'
                  : 'border-[#E5E7EB] bg-white shadow-xs hover:border-[#D1D5DB]'
              }`}
            >
              {plan.highlight && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-[#171717] text-white text-[10px] font-semibold uppercase tracking-wider">
                  Paling Populer
                </div>
              )}
              <div className="space-y-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-lg text-[#171717]">{plan.name}</h3>
                    {plan.name === 'Ultra' && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#B89652] bg-[#191611] px-2 py-0.5 text-[10px] font-semibold text-[#F6DA95]">
                        <Check size={11} aria-hidden="true" />
                        Paket Aktif Saat Ini
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#6B7280]">{plan.desc}</p>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-[#171717]">{plan.price}</span>
                  <span className="text-xs text-[#6B7280]">/{plan.period}</span>
                </div>
                <hr className="border-[#F3F4F6]" />
                <ul className="space-y-2.5 text-xs text-[#374151]">
                  {plan.features.map((feat, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <Check size={14} className="text-green-600 shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="pt-6">
                <button
                  onClick={() => alert(`Paket ${plan.name} dipilih! Hubungi sales untuk aktivasi.`)}
                  className={`w-full py-2.5 rounded-xl font-medium text-xs transition-colors flex items-center justify-center gap-2 ${
                    plan.highlight
                      ? 'bg-[#171717] text-white hover:bg-black'
                      : 'bg-[#F3F4F6] text-[#171717] hover:bg-[#E5E7EB]'
                  }`}
                >
                  <Zap size={14} />
                  <span>Pilih {plan.name}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>
    </main>
  );
};
