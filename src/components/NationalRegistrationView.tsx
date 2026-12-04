import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, FileText } from 'lucide-react';

const DISTRICTS = [
  'Dhaka',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Rangpur',
  'Mymensingh',
  'Cumilla',
  'Bogura',
  'Kurigram',
  'Cox’s Bazar',
];

export function NationalRegistrationView() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [district, setDistrict] = useState('');
  const [upazila, setUpazila] = useState('');
  const [nidLast4, setNidLast4] = useState('');
  const [occupation, setOccupation] = useState('');
  const [motivation, setMotivation] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<number | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/national-registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          phone,
          email,
          district,
          upazila,
          nidLast4,
          occupation,
          motivation,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error || 'Could not submit registration.');
      } else {
        setSubmittedId(payload.id);
        setFullName('');
        setPhone('');
        setEmail('');
        setDistrict('');
        setUpazila('');
        setNidLast4('');
        setOccupation('');
        setMotivation('');
      }
    } catch {
      setError('Network error while submitting registration.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-stone-900">
          National Volunteer & Applicant Registration
        </h2>
        <p className="text-sm text-stone-600 mt-1">
          জাতীয় রেজিস্ট্রেশন সেকশন · Independent registration form for new applicants nationwide.
        </p>
      </div>

      {/* Isolation Policy Card */}
      <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 flex items-start gap-3.5">
        <FileText className="w-5 h-5 text-emerald-800 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-stone-600 leading-relaxed">
          <p className="font-semibold text-stone-900">
            Independent National Registry Notice
          </p>
          <p className="mt-0.5">
            Applications submitted here are stored in an isolated National Registration table for
            committee review and do not automatically modify or merge with the active Member Directory.
          </p>
        </div>
      </div>

      {submittedId !== null ? (
        <div className="bg-white border border-emerald-200 rounded-2xl p-6 sm:p-8 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emerald-800 mx-auto" />
          <h3 className="font-display text-xl font-bold text-stone-900">
            Registration Submitted Successfully
          </h3>
          <p className="text-sm text-stone-600 max-w-md mx-auto">
            Your application has been recorded in the National Registration registry. Reference ID:{' '}
            <span className="font-mono font-semibold text-stone-900">
              REG-{String(submittedId).padStart(4, '0')}
            </span>
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setSubmittedId(null)}
              className="min-h-[44px] px-5 py-2.5 bg-emerald-900 hover:bg-emerald-800 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Submit Another Application
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-7 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="reg-name"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Applicant Full Name *
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="পূর্ণ নাম / Full Name"
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-800/25 focus:border-emerald-800"
              />
            </div>

            <div>
              <label
                htmlFor="reg-phone"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Mobile Number *
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-800/25 focus:border-emerald-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="reg-email"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Email Address (Optional)
              </label>
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="applicant@example.com"
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-800/25 focus:border-emerald-800"
              />
            </div>

            <div>
              <label
                htmlFor="reg-occupation"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Occupation / Profession
              </label>
              <input
                id="reg-occupation"
                type="text"
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                placeholder="e.g. Student, Teacher, Engineer"
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-800/25 focus:border-emerald-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="reg-district"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                District (জেলা) *
              </label>
              <input
                id="reg-district"
                type="text"
                list="bd-districts"
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="Select or type district"
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-800/25 focus:border-emerald-800"
              />
              <datalist id="bd-districts">
                {DISTRICTS.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="reg-upazila"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Upazila / Thana
              </label>
              <input
                id="reg-upazila"
                type="text"
                value={upazila}
                onChange={(e) => setUpazila(e.target.value)}
                placeholder="উপজেলা / থানা"
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-800/25 focus:border-emerald-800"
              />
            </div>

            <div>
              <label
                htmlFor="reg-nid"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                NID / Birth Reg (Last 4)
              </label>
              <input
                id="reg-nid"
                type="text"
                maxLength={10}
                value={nidLast4}
                onChange={(e) => setNidLast4(e.target.value)}
                placeholder="e.g. 4821"
                className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-800/25 focus:border-emerald-800"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="reg-motivation"
              className="block text-xs font-semibold text-stone-700 mb-1.5"
            >
              Volunteer Interest & Field Skills
            </label>
            <textarea
              id="reg-motivation"
              rows={3}
              value={motivation}
              onChange={(e) => setMotivation(e.target.value)}
              placeholder="Briefly share how you would like to contribute (e.g. relief logistics, medical camps, education support)."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-800/25 focus:border-emerald-800"
            />
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] px-5 py-3 bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
          >
            {submitting ? 'Submitting Application...' : 'Submit National Registration'}
          </button>
        </form>
      )}
    </section>
  );
}
