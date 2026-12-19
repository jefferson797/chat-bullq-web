import { api } from '@/lib/api';

export type TipoAlerta = 'LEAD_SEM_RESPOSTA' | 'ESPERANDO' | 'SEM_DONO' | 'ESFRIOU';
export type Gravidade = 'critico' | 'atencao' | 'info';

export interface AlertaAtendimento {
  tipo: TipoAlerta;
  gravidade: Gravidade;
  conversationId: string;
  contato: { id: string; nome: string };
  vendedor: { id: string; nome: string } | null;
  minutos: number;
  desde: string;
  ultimaMensagem: string;
  titulo: string;
  recado: string;
}

export interface VendedorRadar {
  id: string;
  nome: string;
  avatarUrl: string | null;
  esperando: number;
  leadsSemResposta: number;
  maiorEsperaMin: number | null;
  conversasHoje: number;
  primeiraRespostaHojeMin: number | null;
  situacao: 'ok' | 'atencao' | 'critico';
}

export interface RadarAtendimento {
  geradoEm: string;
  dia: string;
  expedienteAberto: boolean;
  resumo: {
    esperandoAgora: number;
    criticos: number;
    leadsSemResposta: number;
    semDono: number;
    maiorEsperaMin: number | null;
    conversasHoje: number;
    primeiraRespostaHojeMin: number | null;
    esfriaram: number;
  };
  vendedores: VendedorRadar[];
  alertas: AlertaAtendimento[];
  regras: {
    lead: { atencao: number; critico: number };
    esperando: { atencao: number; critico: number };
    semDono: number;
    esfriouDias: { de: number; ate: number };
  };
}

export const radarAtendimentoService = {
  async get(): Promise<RadarAtendimento> {
    const { data } = await api.get('/dashboard/radar-atendimento');
    return data.data;
  },
};
