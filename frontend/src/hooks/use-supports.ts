import { useEffect, useState } from 'react';
import { apiErrorMessage } from '../api/http';
import {
  sponsorshipService,
  type SupportCreationPayload,
  type SupportTransactionView,
  type SupportView,
} from '../services/sponsorship-service';

/** Supports and payments of the signed-in user: create, pause, resume and cancel. */
export function useSupports(signedIn: boolean) {
  const [supports, setSupports] = useState<SupportView[]>([]);
  const [transactions, setTransactions] = useState<SupportTransactionView[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busySupportId, setBusySupportId] = useState<string | null>(null);

  useEffect(() => {
    if (!signedIn) {
      return;
    }

    let cancelled = false;

    void Promise.all([
      sponsorshipService.mySupports(),
      sponsorshipService.myTransactions(),
    ])
      .then(([remoteSupports, remoteTransactions]) => {
        if (cancelled) {
          return;
        }

        setSupports(remoteSupports);
        setTransactions(remoteTransactions);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setActionError('Não foi possível carregar seus apoios agora.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [signedIn]);

  const createSupport = async (payload: SupportCreationPayload) => {
    setSubmitting(true);
    setSubmitError(null);

    try {
      const created = await sponsorshipService.createSupport(payload);
      setSupports((state) => [
        created.support,
        ...state.filter((support) => support.id !== created.support.id),
      ]);

      if (created.checkoutUrl) {
        window.location.assign(created.checkoutUrl);
        return;
      }

      setTransactions(await sponsorshipService.myTransactions());
    } catch (error) {
      setSubmitError(
        apiErrorMessage(error, 'Não foi possível registrar o apoio agora.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const changeSupport = async (
    supportId: string,
    action: () => Promise<SupportView[]>,
  ) => {
    setBusySupportId(supportId);
    setActionError(null);

    try {
      setSupports(await action());
    } catch (error) {
      setActionError(
        apiErrorMessage(error, 'Não foi possível alterar o apoio agora.'),
      );
    } finally {
      setBusySupportId(null);
    }
  };

  return {
    supports,
    transactions,
    loading,
    submitting,
    submitError,
    actionError,
    busySupportId,
    createSupport,
    changeSupport,
  };
}
