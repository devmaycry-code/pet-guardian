import type {
  TextReportReason,
  NotificationType,
  HelpType,
  NeedPriority,
  NeedStatus,
  Pet,
  PetStatus,
  Report,
  ReportReason,
  TimelinePostType,
  TrustLevel,
} from '../types/domain';

export const trustLabels: Record<TrustLevel, string> = {
  not_verified: 'Ainda não verificado',
  pending: 'Verificação pendente',
  community_verified: 'Verificado pela comunidade',
  verified: 'Verificado',
  veterinary_verified: 'Verificado por veterinário',
  under_review: 'Em análise',
  suspended: 'Suspenso',
};

export const petStatusLabels: Record<PetStatus, string> = {
  available: 'Busca Pawdrinhos',
  adoption: 'Para adoção',
  treatment: 'Em tratamento',
  urgent: 'Caso urgente',
  temporary_home: 'Em lar temporário',
  adopted: 'Adotado',
  memorial: 'Memorial',
};

/** Personal pets have a home and do not look for sponsors. */
export const petStatusLabel = (pet: Pick<Pet, 'status' | 'tutor'>): string =>
  pet.tutor && pet.status === 'available'
    ? 'Com a família'
    : petStatusLabels[pet.status];

export const helpLabels: Record<HelpType, string> = {
  FOOD: 'Precisa de ração',
  MEDICINE: 'Precisa de remédio',
  TRANSPORT: 'Precisa de transporte',
  FOSTER: 'Precisa de lar temporário',
  LOST: 'Pet perdido',
  VET: 'Procura veterinário',
  OTHER: 'Precisa de ajuda',
};

export const timelineTypeLabels: Record<TimelinePostType, string> = {
  rescue: 'Resgate',
  health: 'Saúde',
  milestone: 'Conquista',
  need: 'Necessidade',
  adoption: 'Adoção',
  letter: 'Cartinha',
  update: 'Atualização',
  vaccine: 'Vacina',
  treatment_completed: 'Tratamento concluído',
};

export const reportReasonLabels: Record<ReportReason, string> = {
  fake_pet: 'Pet suspeito',
  suspicious_image: 'Imagem suspeita',
  fake_campaign: 'Campanha suspeita',
  mistreatment: 'Maus-tratos',
  missing_accountability: 'Falta de prestação de contas',
  misuse_of_money: 'Uso indevido de dinheiro',
  duplicate_profile: 'Perfil duplicado',
  money_request: 'Pediu dinheiro ou vaquinha suspeita',
  offensive_comment: 'Ofensa ou ameaça',
  spam: 'Propaganda ou spam',
};

export const textReportReasons: TextReportReason[] = [
  'offensive_comment',
  'spam',
  'money_request',
];

export const notificationTypeLabels: Record<NotificationType, string> = {
  comment: 'Comentários nos seus pets',
  discussion: 'Outros comentários onde você comentou',
  like: 'Curtidas nos seus pets',
  follow: 'Novos seguidores dos seus pets',
  pet_update: 'Novidades dos pets que você segue',
  help_offer: 'Ofertas de ajuda',
  message: 'Mensagens nas conversas',
};

export const needPriorityLabels: Record<NeedPriority, string> = {
  low: 'Baixa',
  medium: 'Média',
  high: 'Alta',
  critical: 'Crítica',
};

export const needStatusLabels: Record<NeedStatus, string> = {
  open: 'Aberta',
  partially_funded: 'Parcialmente atendida',
  funded: 'Atendida',
  accounting: 'Em prestação de contas',
  completed: 'Finalizada',
};

export const reportStatusLabels: Record<Report['status'], string> = {
  open: 'Recebida',
  reviewing: 'Em análise',
  resolved: 'Procedente',
  dismissed: 'Improcedente',
};

export const speciesLabels: Record<Pet['species'], string> = {
  dog: 'Cão',
  cat: 'Gato',
  rabbit: 'Coelho',
  bird: 'Ave',
  rodent: 'Roedor',
  horse: 'Cavalo',
  reptile: 'Réptil',
  fish: 'Peixe',
  farm: 'Animal de fazenda',
  other: 'Outro animal',
};

export const petAnimal = (pet: Pick<Pet, 'species' | 'speciesName'>): string =>
  pet.speciesName || speciesLabels[pet.species];

export const sexLabels: Record<Pet['sex'], string> = {
  female: 'Fêmea',
  male: 'Macho',
  unknown: 'Não sabemos',
};

export const sizeLabels: Record<Pet['size'], string> = {
  small: 'Pequeno',
  medium: 'Médio',
  large: 'Grande',
};
