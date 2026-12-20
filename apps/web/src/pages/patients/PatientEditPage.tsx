import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, ArrowLeft, AlertCircle, CheckCircle, User, MapPin, Phone } from 'lucide-react';
import { patientsApi } from '../../services/patients';
import { CityAutocomplete } from '../../components/CityAutocomplete';
import { findCityInfo, type CityLocationInfo } from '../../lib/indianCities';
import { CardSkeleton, PageHeader, toast } from '../../components/ui';

const patientSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  dateOfBirth: z.string().optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNKNOWN']).optional(),
  phone: z.string().optional(),
  alternatePhone: z.string().optional(),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  address: z.object({
    street: z.string().optional(),
    line: z.string().optional(),
    city: z.string().optional(),
    district: z.string().optional(),
    state: z.string().optional(),
    pincode: z.string().optional(),
    country: z.string().optional(),
  }).optional(),
  emergencyContact: z.object({
    name: z.string().optional(),
    phone: z.string().optional(),
    relationship: z.string().optional(),
  }).optional(),
});

type PatientForm = z.infer<typeof patientSchema>;

export function PatientEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<PatientForm>({
    resolver: zodResolver(patientSchema),
  });

  useEffect(() => {
    const fetchPatient = async () => {
      try {
        if (!id) return;
        const data = await patientsApi.getById<PatientForm & { dateOfBirth?: string }>(id);
        reset({
          name: data.name,
          dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth).toISOString().split('T')[0] : '',
          gender: data.gender,
          phone: data.phone || '',
          alternatePhone: data.alternatePhone || '',
          email: data.email || '',
          address: data.address || {},
          emergencyContact: data.emergencyContact || {},
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load patient');
      } finally {
        setInitialLoading(false);
      }
    };

    if (id) fetchPatient();
  }, [id, reset]);

  const handleCityTextChange = (val: string) => {
    setValue('address.city', val);
    const localMatch = findCityInfo(val);
    if (localMatch) {
      setValue('address.district', localMatch.district);
      setValue('address.state', localMatch.state);
      setValue('address.pincode', localMatch.pincode);
    }
  };

  const handleLocationSelect = (loc: CityLocationInfo) => {
    setValue('address.city', loc.city);
    if (loc.district) setValue('address.district', loc.district);
    if (loc.state) setValue('address.state', loc.state);
    if (loc.pincode) setValue('address.pincode', loc.pincode);
  };

  const onSubmit = async (data: PatientForm) => {
    if (!id) return;
    setIsLoading(true);
    setError(null);

    try {
      const payload = {
        name: data.name,
        dateOfBirth: data.dateOfBirth || undefined,
        gender: data.gender,
        phone: data.phone || undefined,
        alternatePhone: data.alternatePhone || undefined,
        email: data.email || undefined,
        address: Object.keys(data.address || {}).length > 0 ? data.address : undefined,
        emergencyContact: Object.keys(data.emergencyContact || {}).length > 0 ? data.emergencyContact : undefined,
      };

      await patientsApi.update(id, payload);
      toast.success('Patient updated', data.name);
      navigate(`/patients/${id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update patient';
      setError(msg);
      toast.error('Update failed', msg);
    } finally {
      setIsLoading(false);
    }
  };

  if (initialLoading) {
    return (
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="ui-skeleton h-10 w-56 rounded-lg" />
        <CardSkeleton rows={8} />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-4 ui-fade-in">
      <PageHeader
        onBack={() => navigate(-1)}
        icon={<User className="w-4 h-4" />}
        title="Edit Patient"
        subtitle="Update demographic, address, and emergency contact details."
      />

      {error && (
        <div
          className="p-3 rounded-xl border text-sm flex items-center gap-2"
          style={{ background: 'var(--danger-soft)', borderColor: 'var(--danger)', color: 'var(--danger-text)' }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="card p-5 space-y-5">
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
            <User className="w-3.5 h-3.5" style={{ color: 'var(--primary)' }} /> Personal Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label htmlFor="name" className="label">Full Name *</label>
              <input {...register('name')} id="name" type="text" className="input" />
              {errors.name && <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>{errors.name.message}</p>}
            </div>
            <div>
              <label htmlFor="dateOfBirth" className="label">Date of Birth</label>
              <input
                {...register('dateOfBirth')}
                id="dateOfBirth"
                type="date"
                className="input tnum"
                max={new Date().toISOString().split('T')[0]}
              />
            </div>
            <div>
              <label htmlFor="gender" className="label">Gender</label>
              <select {...register('gender')} id="gender" className="input">
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
                <option value="UNKNOWN">Unknown</option>
              </select>
            </div>
            <div>
              <label htmlFor="phone" className="label">Phone Number</label>
              <input {...register('phone')} id="phone" type="tel" className="input tnum" />
            </div>
            <div>
              <label htmlFor="alternatePhone" className="label">Alternate Phone</label>
              <input {...register('alternatePhone')} id="alternatePhone" type="tel" className="input tnum" />
            </div>
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input {...register('email')} id="email" type="email" className="input" />
              {errors.email && <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>{errors.email.message}</p>}
            </div>
          </div>
        </section>

        <section className="space-y-3 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <h2 className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
            <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--primary)' }} /> Address
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label htmlFor="street" className="label">Street / Area</label>
              <input {...register('address.street')} id="street" type="text" className="input" />
            </div>
            <div>
              <label htmlFor="city" className="label">City</label>
              <CityAutocomplete
                id="city"
                value={watch('address.city') || ''}
                onChange={handleCityTextChange}
                onSelectLocation={handleLocationSelect}
                placeholder="Search any Indian city / town..."
              />
            </div>
            <div>
              <label htmlFor="district" className="label">District</label>
              <input {...register('address.district')} id="district" type="text" className="input" placeholder="Auto-filled from city" />
            </div>
            <div>
              <label htmlFor="state" className="label">State</label>
              <input {...register('address.state')} id="state" type="text" className="input" placeholder="Auto-filled from city" />
            </div>
            <div>
              <label htmlFor="pincode" className="label">Pincode</label>
              <input {...register('address.pincode')} id="pincode" type="text" className="input tnum" placeholder="Auto-filled" />
            </div>
            <div>
              <label htmlFor="country" className="label">Country</label>
              <input {...register('address.country')} id="country" type="text" className="input" placeholder="India" />
            </div>
          </div>
        </section>

        <section className="space-y-3 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <h2 className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
            <Phone className="w-3.5 h-3.5" style={{ color: 'var(--primary)' }} /> Emergency Contact
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label htmlFor="emergencyName" className="label">Name</label>
              <input {...register('emergencyContact.name')} id="emergencyName" type="text" className="input" />
            </div>
            <div>
              <label htmlFor="emergencyPhone" className="label">Phone</label>
              <input {...register('emergencyContact.phone')} id="emergencyPhone" type="tel" className="input tnum" />
            </div>
            <div>
              <label htmlFor="emergencyRelationship" className="label">Relationship</label>
              <input {...register('emergencyContact.relationship')} id="emergencyRelationship" type="text" className="input" />
            </div>
          </div>
        </section>

        <div className="flex justify-end gap-2.5 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <button type="button" onClick={() => navigate(-1)} className="btn-secondary text-sm">
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            Cancel
          </button>
          <button type="submit" className="btn-primary text-sm" disabled={isLoading}>
            {isLoading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving…
              </span>
            ) : (
              <>
                <CheckCircle className="w-4 h-4 mr-1.5" />
                Save Changes
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
