export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      agente_tarefas: {
        Row: {
          agente: string
          created_at: string
          depende_de: string[]
          erro: string | null
          finalizado_em: string | null
          id: string
          iniciado_em: string | null
          lease_ate: string | null
          saida: Json
          status: string
          tentativas: number
          tokens: number
          versao_id: string
        }
        Insert: {
          agente: string
          created_at?: string
          depende_de?: string[]
          erro?: string | null
          finalizado_em?: string | null
          id?: string
          iniciado_em?: string | null
          lease_ate?: string | null
          saida?: Json
          status?: string
          tentativas?: number
          tokens?: number
          versao_id: string
        }
        Update: {
          agente?: string
          created_at?: string
          depende_de?: string[]
          erro?: string | null
          finalizado_em?: string | null
          id?: string
          iniciado_em?: string | null
          lease_ate?: string | null
          saida?: Json
          status?: string
          tentativas?: number
          tokens?: number
          versao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agente_tarefas_versao_id_fkey"
            columns: ["versao_id"]
            isOneToOne: false
            referencedRelation: "analise_versoes"
            referencedColumns: ["id"]
          },
        ]
      }
      analise_comparacoes: {
        Row: {
          analise_id: string
          created_at: string
          diff: Json
          id: string
          impactos: Json
          versao_base_id: string
          versao_nova_id: string
        }
        Insert: {
          analise_id: string
          created_at?: string
          diff?: Json
          id?: string
          impactos?: Json
          versao_base_id: string
          versao_nova_id: string
        }
        Update: {
          analise_id?: string
          created_at?: string
          diff?: Json
          id?: string
          impactos?: Json
          versao_base_id?: string
          versao_nova_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analise_comparacoes_analise_id_fkey"
            columns: ["analise_id"]
            isOneToOne: false
            referencedRelation: "analises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analise_comparacoes_versao_base_id_fkey"
            columns: ["versao_base_id"]
            isOneToOne: false
            referencedRelation: "analise_versoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analise_comparacoes_versao_nova_id_fkey"
            columns: ["versao_nova_id"]
            isOneToOne: true
            referencedRelation: "analise_versoes"
            referencedColumns: ["id"]
          },
        ]
      }
      analise_documentos: {
        Row: {
          analise_id: string
          caminho: string
          consolidado: Json | null
          created_at: string
          descricao: string | null
          disciplina: string
          formato: string
          id: string
          nome: string
          nome_exibicao: string | null
          paginas: number
          pdf_equivalente_id: string | null
          perfil: Json | null
          substituido_por: string | null
          texto: string
          tipo: string
          tipo_documento_id: string | null
          tokens: number
        }
        Insert: {
          analise_id: string
          caminho: string
          consolidado?: Json | null
          created_at?: string
          descricao?: string | null
          disciplina?: string
          formato?: string
          id?: string
          nome: string
          nome_exibicao?: string | null
          paginas?: number
          pdf_equivalente_id?: string | null
          perfil?: Json | null
          substituido_por?: string | null
          texto?: string
          tipo?: string
          tipo_documento_id?: string | null
          tokens?: number
        }
        Update: {
          analise_id?: string
          caminho?: string
          consolidado?: Json | null
          created_at?: string
          descricao?: string | null
          disciplina?: string
          formato?: string
          id?: string
          nome?: string
          nome_exibicao?: string | null
          paginas?: number
          pdf_equivalente_id?: string | null
          perfil?: Json | null
          substituido_por?: string | null
          texto?: string
          tipo?: string
          tipo_documento_id?: string | null
          tokens?: number
        }
        Relationships: [
          {
            foreignKeyName: "analise_documentos_analise_id_fkey"
            columns: ["analise_id"]
            isOneToOne: false
            referencedRelation: "analises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analise_documentos_pdf_equivalente_id_fkey"
            columns: ["pdf_equivalente_id"]
            isOneToOne: false
            referencedRelation: "analise_documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analise_documentos_substituido_por_fkey"
            columns: ["substituido_por"]
            isOneToOne: false
            referencedRelation: "analise_documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analise_documentos_tipo_documento_id_fkey"
            columns: ["tipo_documento_id"]
            isOneToOne: false
            referencedRelation: "tipos_documento_config"
            referencedColumns: ["id"]
          },
        ]
      }
      analise_paginas: {
        Row: {
          analise_id: string
          created_at: string
          documento_id: string
          erro: string | null
          extracao: Json
          id: string
          imagem_path: string | null
          iniciado_em: string | null
          numero: number
          revisoes: number
          status: string
          tentativas: number
          texto: string
          tokens: number
        }
        Insert: {
          analise_id: string
          created_at?: string
          documento_id: string
          erro?: string | null
          extracao?: Json
          id?: string
          imagem_path?: string | null
          iniciado_em?: string | null
          numero: number
          revisoes?: number
          status?: string
          tentativas?: number
          texto?: string
          tokens?: number
        }
        Update: {
          analise_id?: string
          created_at?: string
          documento_id?: string
          erro?: string | null
          extracao?: Json
          id?: string
          imagem_path?: string | null
          iniciado_em?: string | null
          numero?: number
          revisoes?: number
          status?: string
          tentativas?: number
          texto?: string
          tokens?: number
        }
        Relationships: [
          {
            foreignKeyName: "analise_paginas_analise_id_fkey"
            columns: ["analise_id"]
            isOneToOne: false
            referencedRelation: "analises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analise_paginas_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "analise_documentos"
            referencedColumns: ["id"]
          },
        ]
      }
      analise_pendencias: {
        Row: {
          agente: string
          created_at: string
          descricao: string
          id: string
          resolvida: boolean
          resposta: string | null
          severidade: string
          tipo: string
          titulo: string
          versao_id: string
        }
        Insert: {
          agente: string
          created_at?: string
          descricao?: string
          id?: string
          resolvida?: boolean
          resposta?: string | null
          severidade?: string
          tipo?: string
          titulo: string
          versao_id: string
        }
        Update: {
          agente?: string
          created_at?: string
          descricao?: string
          id?: string
          resolvida?: boolean
          resposta?: string | null
          severidade?: string
          tipo?: string
          titulo?: string
          versao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analise_pendencias_versao_id_fkey"
            columns: ["versao_id"]
            isOneToOne: false
            referencedRelation: "analise_versoes"
            referencedColumns: ["id"]
          },
        ]
      }
      analise_revisoes: {
        Row: {
          acao: string
          antes: Json | null
          autor: string
          created_at: string
          depois: Json | null
          elemento_id: string
          id: string
          observacao: string
        }
        Insert: {
          acao: string
          antes?: Json | null
          autor?: string
          created_at?: string
          depois?: Json | null
          elemento_id: string
          id?: string
          observacao?: string
        }
        Update: {
          acao?: string
          antes?: Json | null
          autor?: string
          created_at?: string
          depois?: Json | null
          elemento_id?: string
          id?: string
          observacao?: string
        }
        Relationships: [
          {
            foreignKeyName: "analise_revisoes_elemento_id_fkey"
            columns: ["elemento_id"]
            isOneToOne: false
            referencedRelation: "modelo_elementos"
            referencedColumns: ["id"]
          },
        ]
      }
      analise_versoes: {
        Row: {
          analise_id: string
          confianca: number | null
          created_at: string
          id: string
          motivo: string
          numero: number
          resumo: string
          status: string
        }
        Insert: {
          analise_id: string
          confianca?: number | null
          created_at?: string
          id?: string
          motivo?: string
          numero: number
          resumo?: string
          status?: string
        }
        Update: {
          analise_id?: string
          confianca?: number | null
          created_at?: string
          id?: string
          motivo?: string
          numero?: number
          resumo?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "analise_versoes_analise_id_fkey"
            columns: ["analise_id"]
            isOneToOne: false
            referencedRelation: "analises"
            referencedColumns: ["id"]
          },
        ]
      }
      analises: {
        Row: {
          created_at: string
          enviada_obra_em: string | null
          id: string
          limite_confianca: number
          nome: string
          obra_id: string
          status: string
          versao_atual: number
          vinculada_obra: boolean
        }
        Insert: {
          created_at?: string
          enviada_obra_em?: string | null
          id?: string
          limite_confianca?: number
          nome?: string
          obra_id: string
          status?: string
          versao_atual?: number
          vinculada_obra?: boolean
        }
        Update: {
          created_at?: string
          enviada_obra_em?: string | null
          id?: string
          limite_confianca?: number
          nome?: string
          obra_id?: string
          status?: string
          versao_atual?: number
          vinculada_obra?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "analises_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      compra_documentos: {
        Row: {
          arquivo_path: string
          compra_id: string | null
          created_at: string
          created_by: string | null
          enviado_por_nome: string
          id: string
          nome: string
          nota_id: string | null
          tamanho: number
          tipo: string
        }
        Insert: {
          arquivo_path: string
          compra_id?: string | null
          created_at?: string
          created_by?: string | null
          enviado_por_nome?: string
          id?: string
          nome: string
          nota_id?: string | null
          tamanho?: number
          tipo: string
        }
        Update: {
          arquivo_path?: string
          compra_id?: string | null
          created_at?: string
          created_by?: string | null
          enviado_por_nome?: string
          id?: string
          nome?: string
          nota_id?: string | null
          tamanho?: number
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "compra_documentos_compra_id_fkey"
            columns: ["compra_id"]
            isOneToOne: false
            referencedRelation: "compras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compra_documentos_nota_id_fkey"
            columns: ["nota_id"]
            isOneToOne: false
            referencedRelation: "notas_fiscais"
            referencedColumns: ["id"]
          },
        ]
      }
      compra_historico: {
        Row: {
          compra_id: string
          created_at: string
          created_by: string | null
          descricao: string
          id: string
          usuario_nome: string
        }
        Insert: {
          compra_id: string
          created_at?: string
          created_by?: string | null
          descricao: string
          id?: string
          usuario_nome?: string
        }
        Update: {
          compra_id?: string
          created_at?: string
          created_by?: string | null
          descricao?: string
          id?: string
          usuario_nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "compra_historico_compra_id_fkey"
            columns: ["compra_id"]
            isOneToOne: false
            referencedRelation: "compras"
            referencedColumns: ["id"]
          },
        ]
      }
      compra_itens: {
        Row: {
          compra_id: string
          descricao: string
          id: string
          ordem: number
          preco_unitario: number
          quantidade: number
          unidade: string
        }
        Insert: {
          compra_id: string
          descricao: string
          id?: string
          ordem?: number
          preco_unitario?: number
          quantidade: number
          unidade?: string
        }
        Update: {
          compra_id?: string
          descricao?: string
          id?: string
          ordem?: number
          preco_unitario?: number
          quantidade?: number
          unidade?: string
        }
        Relationships: [
          {
            foreignKeyName: "compra_itens_compra_id_fkey"
            columns: ["compra_id"]
            isOneToOne: false
            referencedRelation: "compras"
            referencedColumns: ["id"]
          },
        ]
      }
      compras: {
        Row: {
          categoria: string
          centro_custo: string | null
          codigo: string
          created_at: string
          created_by: string | null
          created_by_nome: string
          data_compra: string
          desconto: number
          descricao: string
          etapa_id: string | null
          forma_pagamento: string
          fornecedor_id: string
          frete: number
          id: string
          numero_nota: string | null
          numero_pedido: string | null
          obra_id: string
          observacoes: string
          outros_custos: number
          setor: string
          status: string
        }
        Insert: {
          categoria: string
          centro_custo?: string | null
          codigo?: string
          created_at?: string
          created_by?: string | null
          created_by_nome?: string
          data_compra?: string
          desconto?: number
          descricao: string
          etapa_id?: string | null
          forma_pagamento?: string
          fornecedor_id: string
          frete?: number
          id?: string
          numero_nota?: string | null
          numero_pedido?: string | null
          obra_id: string
          observacoes?: string
          outros_custos?: number
          setor: string
          status?: string
        }
        Update: {
          categoria?: string
          centro_custo?: string | null
          codigo?: string
          created_at?: string
          created_by?: string | null
          created_by_nome?: string
          data_compra?: string
          desconto?: number
          descricao?: string
          etapa_id?: string | null
          forma_pagamento?: string
          fornecedor_id?: string
          frete?: number
          id?: string
          numero_nota?: string | null
          numero_pedido?: string | null
          obra_id?: string
          observacoes?: string
          outros_custos?: number
          setor?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "compras_etapa_id_fkey"
            columns: ["etapa_id"]
            isOneToOne: false
            referencedRelation: "etapas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compras_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compras_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      disciplinas_config: {
        Row: {
          ativo: boolean
          coordenador: string
          created_at: string
          id: string
          nome: string
          ordem: number
        }
        Insert: {
          ativo?: boolean
          coordenador: string
          created_at?: string
          id: string
          nome: string
          ordem?: number
        }
        Update: {
          ativo?: boolean
          coordenador?: string
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      estoque_movimentos: {
        Row: {
          created_at: string
          data: string
          id: string
          material: string
          obra_id: string
          observacao: string
          quantidade: number
          servico_id: string | null
          tipo: string
          unidade: string
        }
        Insert: {
          created_at?: string
          data?: string
          id?: string
          material: string
          obra_id: string
          observacao?: string
          quantidade: number
          servico_id?: string | null
          tipo: string
          unidade?: string
        }
        Update: {
          created_at?: string
          data?: string
          id?: string
          material?: string
          obra_id?: string
          observacao?: string
          quantidade?: number
          servico_id?: string | null
          tipo?: string
          unidade?: string
        }
        Relationships: [
          {
            foreignKeyName: "estoque_movimentos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      etapas: {
        Row: {
          created_at: string
          fim: string | null
          id: string
          inicio: string | null
          nome: string
          obra_id: string
          ordem: number
          origem_analise_id: string | null
          origem_ref: string | null
          responsavel: string
        }
        Insert: {
          created_at?: string
          fim?: string | null
          id?: string
          inicio?: string | null
          nome: string
          obra_id: string
          ordem?: number
          origem_analise_id?: string | null
          origem_ref?: string | null
          responsavel?: string
        }
        Update: {
          created_at?: string
          fim?: string | null
          id?: string
          inicio?: string | null
          nome?: string
          obra_id?: string
          ordem?: number
          origem_analise_id?: string | null
          origem_ref?: string | null
          responsavel?: string
        }
        Relationships: [
          {
            foreignKeyName: "etapas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "etapas_origem_analise_id_fkey"
            columns: ["origem_analise_id"]
            isOneToOne: false
            referencedRelation: "analises"
            referencedColumns: ["id"]
          },
        ]
      }
      fornecedores: {
        Row: {
          cnpj: string
          created_at: string
          email: string
          id: string
          nome: string
          telefone: string
        }
        Insert: {
          cnpj?: string
          created_at?: string
          email?: string
          id?: string
          nome: string
          telefone?: string
        }
        Update: {
          cnpj?: string
          created_at?: string
          email?: string
          id?: string
          nome?: string
          telefone?: string
        }
        Relationships: []
      }
      modelo_elementos: {
        Row: {
          agente: string
          ambiente: string
          ambiente_ref: string | null
          atributos: Json
          categoria: string
          confianca: number
          created_at: string
          disciplina: string
          editado_manual: boolean
          etapa: string
          id: string
          memoria_calculo: Json | null
          nome: string
          observacao: string
          origem_info: string
          pavimento: string
          pavimento_ref: string | null
          quantidade: number | null
          ref: string
          removido_revisao: boolean
          setor: string
          status_revisao: string
          subdisciplina: string
          subtipo: string
          tipo: string
          unidade: string
          versao_id: string
        }
        Insert: {
          agente: string
          ambiente?: string
          ambiente_ref?: string | null
          atributos?: Json
          categoria?: string
          confianca?: number
          created_at?: string
          disciplina?: string
          editado_manual?: boolean
          etapa?: string
          id?: string
          memoria_calculo?: Json | null
          nome: string
          observacao?: string
          origem_info?: string
          pavimento?: string
          pavimento_ref?: string | null
          quantidade?: number | null
          ref?: string
          removido_revisao?: boolean
          setor?: string
          status_revisao?: string
          subdisciplina?: string
          subtipo?: string
          tipo?: string
          unidade?: string
          versao_id: string
        }
        Update: {
          agente?: string
          ambiente?: string
          ambiente_ref?: string | null
          atributos?: Json
          categoria?: string
          confianca?: number
          created_at?: string
          disciplina?: string
          editado_manual?: boolean
          etapa?: string
          id?: string
          memoria_calculo?: Json | null
          nome?: string
          observacao?: string
          origem_info?: string
          pavimento?: string
          pavimento_ref?: string | null
          quantidade?: number | null
          ref?: string
          removido_revisao?: boolean
          setor?: string
          status_revisao?: string
          subdisciplina?: string
          subtipo?: string
          tipo?: string
          unidade?: string
          versao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "modelo_elementos_versao_id_fkey"
            columns: ["versao_id"]
            isOneToOne: false
            referencedRelation: "analise_versoes"
            referencedColumns: ["id"]
          },
        ]
      }
      modelo_fontes: {
        Row: {
          documento_id: string | null
          elemento_id: string
          id: string
          pagina: number | null
          pagina_id: string | null
          trecho: string
        }
        Insert: {
          documento_id?: string | null
          elemento_id: string
          id?: string
          pagina?: number | null
          pagina_id?: string | null
          trecho?: string
        }
        Update: {
          documento_id?: string | null
          elemento_id?: string
          id?: string
          pagina?: number | null
          pagina_id?: string | null
          trecho?: string
        }
        Relationships: [
          {
            foreignKeyName: "modelo_fontes_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "analise_documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "modelo_fontes_elemento_id_fkey"
            columns: ["elemento_id"]
            isOneToOne: false
            referencedRelation: "modelo_elementos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "modelo_fontes_pagina_id_fkey"
            columns: ["pagina_id"]
            isOneToOne: false
            referencedRelation: "analise_paginas"
            referencedColumns: ["id"]
          },
        ]
      }
      modelo_relacoes: {
        Row: {
          destino_id: string
          id: string
          origem_id: string
          tipo: string
          versao_id: string
        }
        Insert: {
          destino_id: string
          id?: string
          origem_id: string
          tipo: string
          versao_id: string
        }
        Update: {
          destino_id?: string
          id?: string
          origem_id?: string
          tipo?: string
          versao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "modelo_relacoes_destino_id_fkey"
            columns: ["destino_id"]
            isOneToOne: false
            referencedRelation: "modelo_elementos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "modelo_relacoes_origem_id_fkey"
            columns: ["origem_id"]
            isOneToOne: false
            referencedRelation: "modelo_elementos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "modelo_relacoes_versao_id_fkey"
            columns: ["versao_id"]
            isOneToOne: false
            referencedRelation: "analise_versoes"
            referencedColumns: ["id"]
          },
        ]
      }
      notas_fiscais: {
        Row: {
          arquivo_nome: string
          arquivo_path: string | null
          categoria: string
          compra_id: string | null
          created_at: string
          created_by: string | null
          data_emissao: string
          fornecedor_id: string
          id: string
          numero: string
          obra_id: string
          setor: string
          status: string
          valor: number
        }
        Insert: {
          arquivo_nome?: string
          arquivo_path?: string | null
          categoria: string
          compra_id?: string | null
          created_at?: string
          created_by?: string | null
          data_emissao?: string
          fornecedor_id: string
          id?: string
          numero: string
          obra_id: string
          setor: string
          status?: string
          valor: number
        }
        Update: {
          arquivo_nome?: string
          arquivo_path?: string | null
          categoria?: string
          compra_id?: string | null
          created_at?: string
          created_by?: string | null
          data_emissao?: string
          fornecedor_id?: string
          id?: string
          numero?: string
          obra_id?: string
          setor?: string
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "notas_fiscais_compra_id_fkey"
            columns: ["compra_id"]
            isOneToOne: false
            referencedRelation: "compras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_fiscais_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_fiscais_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_materiais_previstos: {
        Row: {
          comprar_ate: string | null
          created_at: string
          editado_manual: boolean
          etapa: string
          etapa_id: string | null
          id: string
          material: string
          memoria_calculo: string
          obra_id: string
          origem_analise_id: string | null
          origem_elemento_id: string | null
          origem_ref: string | null
          perda: number
          quantidade: number
          servico_id: string | null
          unidade: string
        }
        Insert: {
          comprar_ate?: string | null
          created_at?: string
          editado_manual?: boolean
          etapa?: string
          etapa_id?: string | null
          id?: string
          material: string
          memoria_calculo?: string
          obra_id: string
          origem_analise_id?: string | null
          origem_elemento_id?: string | null
          origem_ref?: string | null
          perda?: number
          quantidade?: number
          servico_id?: string | null
          unidade?: string
        }
        Update: {
          comprar_ate?: string | null
          created_at?: string
          editado_manual?: boolean
          etapa?: string
          etapa_id?: string | null
          id?: string
          material?: string
          memoria_calculo?: string
          obra_id?: string
          origem_analise_id?: string | null
          origem_elemento_id?: string | null
          origem_ref?: string | null
          perda?: number
          quantidade?: number
          servico_id?: string | null
          unidade?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_materiais_previstos_etapa_id_fkey"
            columns: ["etapa_id"]
            isOneToOne: false
            referencedRelation: "etapas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_materiais_previstos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_materiais_previstos_origem_analise_id_fkey"
            columns: ["origem_analise_id"]
            isOneToOne: false
            referencedRelation: "analises"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_sincronizacoes: {
        Row: {
          analise_id: string
          assinatura: string
          created_at: string
          id: string
          obra_id: string
          resumo: Json
          versao_id: string | null
        }
        Insert: {
          analise_id: string
          assinatura?: string
          created_at?: string
          id?: string
          obra_id: string
          resumo?: Json
          versao_id?: string | null
        }
        Update: {
          analise_id?: string
          assinatura?: string
          created_at?: string
          id?: string
          obra_id?: string
          resumo?: Json
          versao_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "obra_sincronizacoes_analise_id_fkey"
            columns: ["analise_id"]
            isOneToOne: false
            referencedRelation: "analises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_sincronizacoes_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      obras: {
        Row: {
          area: string
          arquivada: boolean
          created_at: string
          created_by: string | null
          custo_previsto: number
          id: string
          imagem_url: string | null
          inicio: string | null
          local: string
          nome: string
          previsao: string | null
          responsavel: string
          status: string
          tipo: string
        }
        Insert: {
          area?: string
          arquivada?: boolean
          created_at?: string
          created_by?: string | null
          custo_previsto?: number
          id?: string
          imagem_url?: string | null
          inicio?: string | null
          local?: string
          nome: string
          previsao?: string | null
          responsavel?: string
          status?: string
          tipo?: string
        }
        Update: {
          area?: string
          arquivada?: boolean
          created_at?: string
          created_by?: string | null
          custo_previsto?: number
          id?: string
          imagem_url?: string | null
          inicio?: string | null
          local?: string
          nome?: string
          previsao?: string | null
          responsavel?: string
          status?: string
          tipo?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          ativo: boolean
          created_at: string
          email: string
          id: string
          nome: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          email?: string
          id: string
          nome?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          email?: string
          id?: string
          nome?: string
        }
        Relationships: []
      }
      servicos: {
        Row: {
          created_at: string
          editado_manual: boolean
          etapa_id: string
          fim: string | null
          id: string
          inicio: string | null
          nome: string
          ordem: number
          origem_analise_id: string | null
          origem_ref: string | null
          progresso: number
          quantidade: string
          quantidade_num: number | null
          removido_revisao: boolean
          responsavel: string
          unidade: string
        }
        Insert: {
          created_at?: string
          editado_manual?: boolean
          etapa_id: string
          fim?: string | null
          id?: string
          inicio?: string | null
          nome: string
          ordem?: number
          origem_analise_id?: string | null
          origem_ref?: string | null
          progresso?: number
          quantidade?: string
          quantidade_num?: number | null
          removido_revisao?: boolean
          responsavel?: string
          unidade?: string
        }
        Update: {
          created_at?: string
          editado_manual?: boolean
          etapa_id?: string
          fim?: string | null
          id?: string
          inicio?: string | null
          nome?: string
          ordem?: number
          origem_analise_id?: string | null
          origem_ref?: string | null
          progresso?: number
          quantidade?: string
          quantidade_num?: number | null
          removido_revisao?: boolean
          responsavel?: string
          unidade?: string
        }
        Relationships: [
          {
            foreignKeyName: "servicos_etapa_id_fkey"
            columns: ["etapa_id"]
            isOneToOne: false
            referencedRelation: "etapas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "servicos_origem_analise_id_fkey"
            columns: ["origem_analise_id"]
            isOneToOne: false
            referencedRelation: "analises"
            referencedColumns: ["id"]
          },
        ]
      }
      tipos_documento_config: {
        Row: {
          created_at: string
          disciplina_id: string
          id: string
          nome: string
          ordem: number
        }
        Insert: {
          created_at?: string
          disciplina_id: string
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          created_at?: string
          disciplina_id?: string
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: [
          {
            foreignKeyName: "tipos_documento_config_disciplina_id_fkey"
            columns: ["disciplina_id"]
            isOneToOne: false
            referencedRelation: "disciplinas_config"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_exists: { Args: never; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_team_member: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "compras"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "compras"],
    },
  },
} as const
