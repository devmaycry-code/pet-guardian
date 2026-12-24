import { useState, type FormEvent } from 'react';
import { apiErrorMessage } from '../../api/http';
import { useAuthStore } from '../../context/auth-store';
import { textReportReasons, reportReasonLabels } from '../../data/labels';
import { reportsService } from '../../services/reports-service';
import type { TextReportReason, TextReportTarget } from '../../types/domain';
import { FormError, FormField } from './form-field';
import { VerifyEmailNotice } from './verify-email-notice';

/** Report of something a person wrote, made where it appears. */
export function ReportForm({
  target,
  notice,
  onClose,
  onSent,
}: {
  target: TextReportTarget;
  notice?: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const emailVerified = useAuthStore(
    (state) => state.currentUser?.emailVerified !== false,
  );
  const [reason, setReason] = useState<TextReportReason>(textReportReasons[0]);
  const [description, setDescription] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!emailVerified) {
    return <VerifyEmailNotice />;
  }

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSending(true);
    setError(null);

    try {
      await reportsService.reportText(target, reason, description);
      onSent();
    } catch (requestError) {
      setError(
        apiErrorMessage(requestError, 'Não foi possível denunciar agora.'),
      );
      setSending(false);
    }
  };

  return (
    <form
      className="mt-2 space-y-4 rounded-xl border border-line p-4"
      onSubmit={(event) => {
        void send(event);
      }}
    >
      {notice ? <p className="text-sm">{notice}</p> : null}
      <FormField label="Motivo da denúncia">
        <select
          className="field"
          value={reason}
          onChange={(event) =>
            setReason(event.target.value as TextReportReason)
          }
        >
          {textReportReasons.map((value) => (
            <option key={value} value={value}>
              {reportReasonLabels[value]}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label="Quer explicar melhor? (opcional)">
        <textarea
          className="field min-h-20"
          maxLength={2000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </FormField>
      <FormError message={error} />
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-act" disabled={sending} type="submit">
          {sending ? 'Enviando...' : 'Enviar denúncia'}
        </button>
        <button className="btn btn-quiet" onClick={onClose} type="button">
          Cancelar
        </button>
      </div>
    </form>
  );
}
